# Put HireProof online with Azure for Students

This creates one Ubuntu server that runs everything: website, backend, database and AI model.
Only the web server can be reached from the internet, and it gets its HTTPS certificate by itself.

| File | Job |
|---|---|
| `main.bicep` | Azure server, address, firewall, nightly shutdown and budget alert |
| `setup.sh` | Runs once on the new server: installs Docker, downloads this repository, starts the app |
| `compose.yml`, `Caddyfile` | The programs that run, and the web server's rules |
| `compose.local.yml` | Tests the same setup on your own computer |

## Cost

**This uses your student credit.** At December 2026 list prices in Korea Central, before tax: about $0.21 for each hour
the server is on, plus about $6 a month for its disk and address, even while it is off. Left on all month, that is about $161.
The budget emails are only warnings; they do not stop anything.

## Test on your own computer first

Needs Docker Desktop, and Ollama running with `llama3.2`. In PowerShell, from the main folder:

```powershell
$env:SITE_ADDRESS=":80"; $env:STAFF_TOKEN="local-test-only"
docker compose -f deploy/compose.yml -f deploy/compose.local.yml up -d --build
```

Open http://localhost:8080. To stop, use the same command with `down` in place of `up -d --build`.

## Create the server

The server downloads the code from GitHub, so push your changes first.

```powershell
az provider register --namespace Microsoft.Compute --wait
az provider register --namespace Microsoft.Network --wait
az provider register --namespace Microsoft.DevTestLab --wait
az provider register --namespace Microsoft.Consumption --wait
az vm list-usage --location koreacentral --output table     # needs 4 free "Total Regional vCPUs"
ssh-keygen -t ed25519 -f $HOME\.ssh\hireproof
az group create --name rg-hireproof --location koreacentral
```

```powershell
az deployment group create --resource-group rg-hireproof --template-file deploy/main.bicep `
  --parameters dnsLabel=YOUR-NAME alertEmail=YOU@EXAMPLE.COM sshSource=YOUR.IP.ADDRESS `
  sshPublicKey="$(Get-Content $HOME\.ssh\hireproof.pub)" --query properties.outputs
```

Use `what-if` in place of `create` to see the changes without making them. After creation, allow time for the server
to build the app and download the AI model. The result shows the web address and the sign-in command.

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
