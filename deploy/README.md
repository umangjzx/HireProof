# Put HireProof online with Azure for Students

This creates one Ubuntu server that runs the website, backend and database. The AI is a separate Azure AI
model, so **offer text, including names and phone numbers, goes to Microsoft Azure**. The app tells students so.
Only the web server can be reached from the internet, and it gets its HTTPS certificate by itself.

| File | Job |
|---|---|
| `main.bicep` | Azure server, address, firewall, nightly shutdown and budget alert |
| `setup.sh` | Runs once on the new server: installs Docker, downloads this repository, starts the app |
| `compose.yml`, `Caddyfile` | The programs that run, and the web server's rules |
| `compose.local.yml` | Tests the same setup on your own computer |

## Cost

**This uses your student credit.** At December 2026 list prices in Korea Central, before tax: about $0.05 for each hour
the server is on, plus about $6 a month for its disk and address, even while it is off. Left on all month, that is about $44.
**For a short demo, create the server a day before and delete it afterwards:** the disk and address are charged by time,
so three days left on is about $4.40. Deleting is the only way to stop all server charges.
The AI adds about $0.001 for each scan, so at most about $10 a month at the default limit of 300 scans a day.

The budget emails cover the server, not the AI. They are only warnings; they do not stop anything.

## Create the AI model

`YOUR-AI-NAME` must be unique in all of Azure. There is no charge while nobody uses it.

```powershell
az provider register --namespace Microsoft.CognitiveServices --wait
az group create --name hireproof-ai --location koreacentral
az cognitiveservices account create --name YOUR-AI-NAME --resource-group hireproof-ai --location koreacentral `
  --kind AIServices --sku S0 --custom-domain YOUR-AI-NAME
az cognitiveservices account deployment create --name YOUR-AI-NAME --resource-group hireproof-ai `
  --deployment-name gpt-4.1-mini --model-name gpt-4.1-mini --model-version 2025-04-14 --model-format OpenAI `
  --sku-name GlobalStandard --sku-capacity 100
```

Microsoft plans to retire `gpt-4.1-mini` on 14 April 2027. Before then, create another model, test it with `backend/eval/run_eval.py`
and set `AZURE_AI_MODEL` in `deploy/.env`. If the model stops answering, HireProof still works, with the fixed rules only.

## Test on your own computer first

Needs Docker Desktop, and `STAFF_TOKEN`, `AZURE_AI_URL` and `AZURE_AI_KEY` in `backend/.env`. In PowerShell, from the main folder:

```powershell
$env:SITE_ADDRESS=":80"
docker compose --env-file backend/.env -f deploy/compose.yml -f deploy/compose.local.yml up -d --build
```

Open http://localhost:8080. To stop, use the same command with `down` in place of `up -d --build`.

## Create the server

The server downloads the code from GitHub, so push your changes first.

```powershell
az provider register --namespace Microsoft.Compute --wait
az provider register --namespace Microsoft.Network --wait
az provider register --namespace Microsoft.DevTestLab --wait
az provider register --namespace Microsoft.Consumption --wait
az vm list-usage --location koreacentral --output table     # needs 2 free in "Total Regional vCPUs" and in "Standard Bsv2 Family vCPUs"
ssh-keygen -t ed25519 -f $HOME\.ssh\hireproof
az group create --name rg-hireproof --location koreacentral
```

```powershell
az deployment group create --resource-group rg-hireproof --template-file deploy/main.bicep `
  --parameters dnsLabel=YOUR-NAME aiName=YOUR-AI-NAME sshSource=YOUR.IP.ADDRESS `
  sshPublicKey="$(Get-Content $HOME\.ssh\hireproof.pub)" --query properties.outputs
```

Budget emails go to the owner of the subscription. Add `alertEmail=YOU@EXAMPLE.COM` to send them there too, with a warning before each nightly shutdown.

Use `what-if` in place of `create` to see the changes without making them. After creation, allow time for the server
to build the app. The result shows the web address and the sign-in command.

## Use it

```powershell
az vm start --resource-group rg-hireproof --name hireproof-vm
az vm deallocate --resource-group rg-hireproof --name hireproof-vm
```

Turn it off with `deallocate`. Shutting down from inside the server does not stop the charges. It also turns off by itself at 10:30 pm India time.
The app starts again with the server, and the web address stays the same.

On the server (`ssh -i $HOME\.ssh\hireproof azureuser@YOUR-ADDRESS`):

| To | Run |
|---|---|
| See the staff password | `sudo grep STAFF_TOKEN /opt/hireproof/deploy/.env` |
| Follow the first setup | `sudo tail -f /var/log/cloud-init-output.log` |
| See the app's messages | `cd /opt/hireproof/deploy && sudo docker compose logs --tail 50` |
| Update the app | `cd /opt/hireproof && sudo git pull && cd deploy && sudo docker compose up -d --build` |

To delete the server **and every saved case**: `az group delete --name rg-hireproof`. This cannot be undone.

If sign-in times out, your internet address has changed. Allow the new one:

```powershell
az network nsg rule update --resource-group rg-hireproof --nsg-name hireproof-nsg --name ssh `
  --source-address-prefixes (Invoke-RestMethod https://api.ipify.org)
```

## Usage limits

Change these in `deploy/.env` on the server, then run `sudo docker compose up -d`. `0` means no limit.

| Setting | Default | Meaning |
|---|---|---|
| `SCANS_PER_HOUR` | 60 | Offers and re-checks per network address. A college network often shares one address |
| `SCANS_PER_DAY` | 300 | Offers and re-checks for everyone together |
| `REPORTS_PER_HOUR` | 30 | Reports to the placement cell, per network address |
| `MAX_RUNNING` | 2 | Offers investigated at the same time |
| `MAX_WAITING` | 10 | Offers waiting. After that, students are asked to try later |

Ten wrong staff passwords from one address lock the portal for that address for up to 15 minutes. A restart clears all counts.

## Before real students use it

There is no privacy policy, consent step or way to delete a case yet. Use only made-up offers until those exist.
The database is not backed up.
