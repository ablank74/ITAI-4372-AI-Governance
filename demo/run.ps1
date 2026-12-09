# CareQueue demo runner (nginx + FastAPI + TypeScript UI). Everything builds inside Docker; nothing is installed on the host.
#   .\run.ps1            build and start, then open http://localhost:8080
#   .\run.ps1 -Stage check   run notebook\Demo_API_Check.ipynb against the running demo (saves .ipynb and .html with output)
#   .\run.ps1 -Stage logs    follow the container logs
#   .\run.ps1 -Stage reset   clear the saved demo queue and audit log
#   .\run.ps1 -Stage down    stop the demo
# The model comes from ..\container\output\model, which notebook 01 writes (run ..\container\run.ps1 -Stage lab first).
param([string]$Stage = "up")
Set-Location $PSScriptRoot
switch ($Stage) {
  "up" {
    if (-not (Test-Path ..\container\output\model\weights.npy)) { Write-Host "No exported model found. Run ..\container\run.ps1 -Stage lab first."; exit 1 }
    docker compose up -d --build
    Write-Host "Demo is starting. Open http://localhost:8080 (the API health check takes a few seconds)."
  }
  "check" {
    docker run --rm --network demo_default -v "${PWD}/notebook:/work/notebook" -v "${PWD}\..\container\output\model:/work/model:ro" -w /work itai4372-final sh -c "jupyter nbconvert --to notebook --execute --inplace notebook/Demo_API_Check.ipynb && jupyter nbconvert --to html notebook/Demo_API_Check.ipynb"
  }
  "logs"  { docker compose logs -f }
  "reset" { Remove-Item -Force -ErrorAction SilentlyContinue state\state.json; docker compose restart api }
  "down"  { docker compose down }
}
