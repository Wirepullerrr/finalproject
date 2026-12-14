# finalproject

**Data Quality and Health Patterns in U.S. Public Health**\
BST260 Final Project — Fall 2026\
Zun Cao \| Harvard University

## Project overview

This project uses two public health datasets to explore how data
quality, statistical modeling, and influential observations affect the
interpretation of health patterns. The first study examines the
association between sleep duration and systolic blood pressure in the
NHANES teaching dataset. The second investigates seasonal differences in
the frequency and size of reported waterborne outbreaks using historical
CDC surveillance data.

Both studies emphasize reproducibility, uncertainty, and sensitivity
analysis. Interactive graphics and searchable tables allow readers to
explore the findings and compare alternative analytical choices.

## Study 1: Sleep duration and blood pressure

**6,902 complete records \| 4,412 distinct participant IDs \| NHANES
2009–2012**

After adjustment for age, gender and BMI, each additional reported hour
of sleep was associated with 0.42 mmHg lower systolic blood pressure
(95% CI: −0.80 to −0.05; p = 0.026). The estimated association remained
negative in sensitivity analyses, but their confidence intervals
included zero. These findings suggest a modest, sample-sensitive
association rather than a causal effect or nationally representative
estimate.

![Forest plot comparing the adjusted sleep coefficient and two
sensitivity analyses, with 95% confidence
intervals.](reference/figures/nhanes-overview.png)

Forest plot comparing the adjusted sleep coefficient and two sensitivity
analyses, with 95% confidence intervals.

[**Read Study 1 and explore the interactive
charts.**](https://wirepullerrr.github.io/finalproject/articles/nhanes-analysis.html)

## Study 2: Seasonal patterns in waterborne outbreaks

**3,106 outbreak reports \| 1971–2023 \| CDC NORS**

Summer accounted for 47.9% of reports and had a higher median outbreak
size than other seasons (12 versus 7 illnesses). However, the mean was
lower in summer (92.9 versus 319.0). A single Wisconsin outbreak in 1993
accounted for approximately 61.6% of reported illnesses in the dataset.
Excluding that event changed the unadjusted summer-to-other-seasons mean
ratio from 0.29 to 1.33. The adjusted ratio also reversed, from 0.30 to
1.41. All four robust confidence intervals included one. Reported counts
do not measure population-level incidence.

![Mean reported illnesses per outbreak in summer and other seasons, with
and without the largest
outbreak.](reference/figures/waterborne-overview.png)

Mean reported illnesses per outbreak in summer and other seasons, with
and without the largest outbreak.

[**Read Study 2 and explore the interactive
charts.**](https://wirepullerrr.github.io/finalproject/articles/waterborne-analysis.html)

## Data and scientific background

- [NHANES teaching dataset and
  documentation](https://cran.r-project.org/package=NHANES)
- [CDC National Outbreak Reporting System
  dataset](https://data.cdc.gov/Foodborne-Waterborne-and-Related-Diseases/NORS/5xkq-dg7x/about_data)
- Grandner et al. (2014). [Habitual sleep duration and cardiometabolic
  risk factors](https://doi.org/10.1016/j.sleep.2013.09.012). *Sleep
  Medicine*, 15(1), 42–50.
- Collier et al. (2021). [Burden and healthcare cost of infectious
  waterborne disease](https://doi.org/10.3201/eid2701.190676). *Emerging
  Infectious Diseases*, 27(1), 140–149.
- Mac Kenzie et al. (1994). [Milwaukee cryptosporidium
  outbreak](https://doi.org/10.1056/NEJM199407213310304). *New England
  Journal of Medicine*, 331, 161–167.

## Reproducibility

The two vignettes contain the data preparation, statistical analyses,
code, references, limitations, and AI usage disclosures. Code is folded
by default and can be expanded by readers. The original [project
proposal](https://wirepullerrr.github.io/finalproject/articles/proposal.html)
is retained.

Install the package from GitHub:

``` r

devtools::install_github("Wirepullerrr/finalproject")
data("waterborne", package = "finalproject")
```

The [project website](https://wirepullerrr.github.io/finalproject/) is
generated using pkgdown and hosted on GitHub Pages.

## AI Usage

Model: GPT-6.2.

Prompts:

How can I choose statistical models that are appropriate for my research
questions?

How can I use interactive plots and dynamic tables to help readers
explore the results themselves?

How can I organize the README so that readers can understand the main
findings without reading all the vignettes?

I also used GPT to redesign the homepage and generate custom CSS and
JavaScript to improve the website’s layout and visual presentation. “How
can I improve the homepage design to make the research findings more
visually appealing and easier to explore?”

What I learned: One thing I learned from this project is that choosing a
statistical model requires more than just comparing p-values. It is also
important to consider the assumptions of each model and whether the
results make sense in the context of the research question. I also
wanted my visualizations to help readers explore the data and draw their
own conclusions.

More details about AI usage are included in the individual vignettes.
