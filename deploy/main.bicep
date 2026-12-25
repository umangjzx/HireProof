// One server for HireProof: address, firewall, Ubuntu server, nightly shutdown and budget alert.
targetScope = 'resourceGroup'

param location string = resourceGroup().location
// Student accounts are allowed only some server types. This one has 2 processors and 4 GB.
param vmSize string = 'Standard_B2ls_v2'
@description('First part of the web address. Must be unique in the region.')
param dnsLabel string
@description('Name of the Azure AI resource, and the resource group it is in.')
param aiName string
param aiGroup string = 'hireproof-ai'
@description('Public half of your SSH key.')
param sshPublicKey string
@description('The only internet address allowed to sign in to the server.')
param sshSource string
@description('Optional. Gets budget and shutdown emails. Budget emails always go to the owner of the subscription too.')
param alertEmail string = ''
@description('Nightly shutdown, India time, as HHmm.')
param shutdownTime string = '2230'
param monthlyBudget int = 10
@description('First day of this month.')
param budgetStart string = utcNow('yyyy-MM-01')

var name = 'hireproof'
param adminUser string = 'azureuser'

// Its key goes straight to the server, so nobody has to copy it.
resource ai 'Microsoft.CognitiveServices/accounts@2024-10-01' existing = {
  name: aiName
  scope: resourceGroup(aiGroup)
}

resource nsg 'Microsoft.Network/networkSecurityGroups@2024-01-01' = {
  name: '${name}-nsg'
  location: location
  properties: {
    securityRules: [
      {
        name: 'web'
        properties: {
          priority: 100
          direction: 'Inbound'
          access: 'Allow'
          protocol: 'Tcp'
          sourceAddressPrefix: 'Internet'
          sourcePortRange: '*'
          destinationAddressPrefix: '*'
          destinationPortRanges: ['80', '443']
        }
      }
      {
        name: 'ssh'
        properties: {
          priority: 110
          direction: 'Inbound'
          access: 'Allow'
          protocol: 'Tcp'
          sourceAddressPrefix: sshSource
          sourcePortRange: '*'
          destinationAddressPrefix: '*'
          destinationPortRange: '22'
        }
      }
    ]
  }
}

resource vnet 'Microsoft.Network/virtualNetworks@2024-01-01' = {
  name: '${name}-vnet'
  location: location
  properties: {
    addressSpace: { addressPrefixes: ['10.0.0.0/24'] }
    subnets: [
      {
        name: 'default'
        properties: {
          addressPrefix: '10.0.0.0/27'
          networkSecurityGroup: { id: nsg.id }
        }
      }
    ]
  }
}

resource ip 'Microsoft.Network/publicIPAddresses@2024-01-01' = {
  name: '${name}-ip'
  location: location
  sku: { name: 'Standard' }
  properties: {
    publicIPAllocationMethod: 'Static'
    dnsSettings: { domainNameLabel: dnsLabel }
  }
}

resource nic 'Microsoft.Network/networkInterfaces@2024-01-01' = {
  name: '${name}-nic'
  location: location
  properties: {
    ipConfigurations: [
      {
        name: 'main'
        properties: {
          subnet: { id: vnet.properties.subnets[0].id }
          publicIPAddress: { id: ip.id }
        }
      }
    ]
  }
}

resource vm 'Microsoft.Compute/virtualMachines@2024-03-01' = {
  name: '${name}-vm'
  location: location
  properties: {
    hardwareProfile: { vmSize: vmSize }
    securityProfile: {
      securityType: 'TrustedLaunch'
      uefiSettings: { secureBootEnabled: true, vTpmEnabled: true }
    }
    storageProfile: {
      imageReference: {
        publisher: 'Canonical'
        offer: 'ubuntu-24_04-lts'
        sku: 'server'
        version: 'latest'
      }
      osDisk: {
        createOption: 'FromImage'
        diskSizeGB: 32
        managedDisk: { storageAccountType: 'StandardSSD_LRS' }
        deleteOption: 'Delete'
      }
    }
    osProfile: {
      computerName: name
      adminUsername: adminUser
      customData: base64('#!/bin/bash\ncat > /root/setup.sh <<"END_SETUP"\n${replace(loadTextContent('setup.sh'), '\r', '')}\nEND_SETUP\n(umask 077; printf "AZURE_AI_URL=https://${aiName}.openai.azure.com\\nAZURE_AI_KEY=${ai.listKeys().key1}\\n" > /root/ai.env)\nbash /root/setup.sh ${ip.properties.dnsSettings.fqdn}\n')
      linuxConfiguration: {
        disablePasswordAuthentication: true
        ssh: {
          publicKeys: [
            { path: '/home/${adminUser}/.ssh/authorized_keys', keyData: sshPublicKey }
          ]
        }
      }
    }
    networkProfile: { networkInterfaces: [{ id: nic.id }] }
  }
}

resource shutdown 'Microsoft.DevTestLab/schedules@2018-09-15' = {
  name: 'shutdown-computevm-${vm.name}'
  location: location
  properties: {
    status: 'Enabled'
    taskType: 'ComputeVmShutdownTask'
    dailyRecurrence: { time: shutdownTime }
    timeZoneId: 'India Standard Time'
    targetResourceId: vm.id
    notificationSettings: {
      status: empty(alertEmail) ? 'Disabled' : 'Enabled'
      timeInMinutes: 30
      emailRecipient: alertEmail
    }
  }
}

resource budget 'Microsoft.Consumption/budgets@2023-11-01' = {
  name: '${name}-budget'
  properties: {
    category: 'Cost'
    amount: monthlyBudget
    timeGrain: 'Monthly'
    timePeriod: { startDate: budgetStart }
    notifications: {
      half: { enabled: true, operator: 'GreaterThan', threshold: 50, contactEmails: empty(alertEmail) ? [] : [alertEmail], contactRoles: ['Owner'] }
      most: { enabled: true, operator: 'GreaterThan', threshold: 90, contactEmails: empty(alertEmail) ? [] : [alertEmail], contactRoles: ['Owner'] }
    }
  }
}

output url string = 'https://${ip.properties.dnsSettings.fqdn}'
output ssh string = 'ssh ${adminUser}@${ip.properties.dnsSettings.fqdn}'
