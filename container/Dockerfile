# Final project container (CareQueue Health Responsible-AI prototype). CPU only, no GPU needed.
# Only dependencies live in the image. Notebooks (notebook/, all the code), data (data/) and results (output/) are mounted
# from this folder at run time, so nothing is written to the host outside Final/container and deleting the folder
# removes everything (course ground rule 1).
FROM python:3.11-slim
WORKDIR /work
# LaTeX + pandoc so `jupyter nbconvert --to pdf` works inside the container (no host tools). Own layer, first, so a
# change to requirements.txt does not reinstall LaTeX.
RUN apt-get update \
 && apt-get install -y --no-install-recommends pandoc texlive-xetex texlive-latex-recommended \
      texlive-latex-extra texlive-fonts-recommended texlive-plain-generic lmodern \
 && rm -rf /var/lib/apt/lists/*
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
ENV PYTHONDONTWRITEBYTECODE=1 MPLBACKEND=Agg WORK=/work
# Slide rendering for visual QA of the .pptx (02_Build_Slides.ipynb: pptx -> pdf -> jpg). Own last layer so the layers above stay cached.
RUN apt-get update \
 && apt-get install -y --no-install-recommends libreoffice-impress poppler-utils fonts-liberation fonts-crosextra-carlito fonts-crosextra-caladea \
 && rm -rf /var/lib/apt/lists/*
