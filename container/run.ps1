# Final project container runner. All code lives in Jupyter notebooks (notebook\*.ipynb); there are no standalone .py files.
# Nothing is installed on the host. Each stage executes notebooks in the container and saves the executed .ipynb plus
# .html and .pdf copies, so the notebooks with their output are the evidence.
#   .\run.ps1                 build image; run 00 (data), 01 (lab) and 02 (slides); export .ipynb/.html/.pdf; log to output\run_log.txt
#   .\run.ps1 -Stage lab      run 00 and 01 only (data + analysis)
#   .\run.ps1 -Stage pptx     run 02 only (rebuild Final_Presentation.pptx from Final_Slides_Draft.md and re-render the slides)
#   .\run.ps1 -Stage jupyter  start Jupyter Lab at http://localhost:8890 to explore interactively
#   .\run.ps1 -Stage export   run 03 (Markdown -> .docx). Only after Final_Draft.md is final.
# A notebook that is not present (for example 02 and 03 in the public repo) is skipped.
param([string]$Stage = "all")
Set-Location $PSScriptRoot
New-Item -ItemType Directory -Force output, data, notebook | Out-Null
docker build -t itai4372-final . | Out-Host
$mounts = @("-v", "${PWD}/data:/work/data", "-v", "${PWD}/output:/work/output", "-v", "${PWD}/notebook:/work/notebook", "-v", "${PWD}\..:/work/module")
function Run-Notebooks($names) {
  $present = @($names | Where-Object { Test-Path (Join-Path "notebook" "$_.ipynb") })
  if ($present.Count -eq 0) { Write-Host "No matching notebooks found in notebook\."; return }
  $cmd = ($present | ForEach-Object { "jupyter nbconvert --to notebook --execute --inplace notebook/$_.ipynb && jupyter nbconvert --to html notebook/$_.ipynb && jupyter nbconvert --to pdf notebook/$_.ipynb" }) -join " && "
  docker run --rm @mounts -w /work itai4372-final sh -c $cmd
}
switch ($Stage) {
  "all" {
    & {
      Get-Date -Format "yyyy-MM-dd HH:mm:ss"
      Run-Notebooks @("00_Data_Generation", "01_Final_Lab_Notebook", "02_Build_Slides")
      Get-Date -Format "yyyy-MM-dd HH:mm:ss"
    } 2>&1 | Tee-Object -FilePath output\run_log.txt
  }
  "lab"     { Run-Notebooks @("00_Data_Generation", "01_Final_Lab_Notebook") }
  "pptx"    { Run-Notebooks @("02_Build_Slides") }
  "jupyter" { docker run --rm -it -p 8890:8888 @mounts itai4372-final jupyter lab --ip=0.0.0.0 --port=8888 --no-browser --allow-root --notebook-dir=/work --ServerApp.token='' --ServerApp.password='' }
  "export"  { Run-Notebooks @("03_Export_Docx") }
}
