# Data Quality and Health Patterns in U.S. Public Health

<p class="lede">This project uses two public health datasets to explore how data quality, statistical modeling, and influential observations affect the interpretation of health patterns.</p>

<p class="byline">Zun Cao, Harvard University. BST260 final project, Fall 2026.</p>

<div class="key-estimates">

## Key estimates

Every headline estimate from the two studies, with its 95% confidence interval. The dashed line marks no difference: 0 mmHg in Study 1 and a ratio of 1 in Study 2.

<div class="estimates" data-scale="linear" data-null="0" data-title="Study 1: Sleep and blood pressure" data-axis="Difference in systolic blood pressure per additional hour of sleep (mmHg)" data-below="Lower with more sleep" data-above="Higher with more sleep">

| Study 1, adjusted for age, gender and BMI | Sample | Records | Estimate | 95% CI |
|:------------------------------------------|:-------|--------:|---------:|-------:|
| All complete adult records | Full | 6,902 | −0.42 | −0.80 to −0.05 |
| Sleep of 4–10 hours only | Sensitivity | 6,798 | −0.34 | −0.74 to 0.06 |
| One record per participant | Sensitivity | 4,412 | −0.31 | −0.66 to 0.05 |

</div>

<div class="estimates" data-scale="log" data-null="1" data-title="Study 2: Waterborne outbreaks" data-axis="Ratio of mean illnesses per outbreak, summer to other seasons (log scale)" data-below="Smaller in summer" data-above="Larger in summer">

| Study 2, summer versus other seasons | Sample | Records | Mean ratio | 95% CI |
|:-------------------------------------|:-------|--------:|-----------:|-------:|
| All reports, unadjusted | Full | 3,106 | 0.29 | 0.06 to 1.38 |
| All reports, adjusted | Full | 3,106 | 0.30 | 0.06 to 1.48 |
| Without the 1993 outbreak, unadjusted | Sensitivity | 3,105 | 1.33 | 0.86 to 2.04 |
| Without the 1993 outbreak, adjusted | Sensitivity | 3,105 | 1.41 | 0.91 to 2.16 |

</div>

<p class="figure-note">Full: the complete analysis sample. Sensitivity: the same model refitted on a reduced sample. Study 1 intervals use participant-clustered standard errors (HC3 for one record per participant); Study 2 intervals use robust HC0 standard errors, and its adjusted models add region, reporting period and exposure category.</p>

</div>

<div class="studies">
<div class="study">

## Study 1: Sleep duration and blood pressure

**Question:** Among adults aged 20 years or older in the NHANES teaching dataset, is reported sleep duration associated with systolic blood pressure after accounting for age, gender and BMI?

After adjustment for age, gender and BMI, each additional reported hour of sleep was associated with 0.42 mmHg lower systolic blood pressure (95% CI: −0.80 to −0.05; p = 0.026). The estimated association remained negative in sensitivity analyses, but their confidence intervals included zero. These findings suggest a modest, sample-sensitive association rather than a causal effect or nationally representative estimate.

- **Data:** NHANES teaching dataset, 2009–2012 survey cycles
- **Sample:** 6,902 complete records from 4,412 distinct participant IDs
- **Model:** Linear regression with participant-clustered standard errors

[Read Study 1 and explore the interactive charts](https://wirepullerrr.github.io/finalproject/articles/nhanes-analysis.html)

</div>
<div class="study">

## Study 2: Seasonal patterns in waterborne outbreaks

**Question:** Among reported waterborne outbreaks, are those beginning in June–August associated with a higher mean reported illness count per outbreak than those beginning in other months?

Summer accounted for 47.9% of reports and had a higher median outbreak size than other seasons (12 versus 7 illnesses). However, the mean was lower in summer (92.9 versus 319.0). A single Wisconsin outbreak in 1993 accounted for approximately 61.6% of reported illnesses in the dataset. Excluding that event changed the unadjusted summer-to-other-seasons mean ratio from 0.29 to 1.33. The adjusted ratio also reversed, from 0.30 to 1.41. All four robust confidence intervals included one. Reported counts do not measure population-level incidence.

- **Data:** CDC National Outbreak Reporting System, 1971–2023
- **Sample:** 3,106 waterborne outbreak reports
- **Model:** Poisson mean model with robust (HC0) standard errors

[Read Study 2 and explore the interactive charts](https://wirepullerrr.github.io/finalproject/articles/waterborne-analysis.html)

</div>
</div>

## Data and scientific background

- [NHANES teaching dataset and documentation](https://cran.r-project.org/package=NHANES)
- [CDC National Outbreak Reporting System dataset](https://data.cdc.gov/Foodborne-Waterborne-and-Related-Diseases/NORS/5xkq-dg7x/about_data)
- Grandner et al. (2014). [Habitual sleep duration and cardiometabolic risk factors](https://doi.org/10.1016/j.sleep.2013.09.012). *Sleep Medicine*, 15(1), 42–50.
- Collier et al. (2021). [Burden and healthcare cost of infectious waterborne disease](https://doi.org/10.3201/eid2701.190676). *Emerging Infectious Diseases*, 27(1), 140–149.
- Mac Kenzie et al. (1994). [Milwaukee cryptosporidium outbreak](https://doi.org/10.1056/NEJM199407213310304). *New England Journal of Medicine*, 331, 161–167.

## Reproducibility

Both studies emphasize reproducibility, uncertainty, and sensitivity analysis. Interactive graphics and searchable tables allow readers to explore the findings and compare alternative analytical choices.

The two vignettes contain the data preparation, statistical analyses, code, references, limitations, and AI usage disclosures. Code is folded by default and can be expanded by readers. The original [project proposal](https://wirepullerrr.github.io/finalproject/articles/proposal.html) is retained.

Install the package from GitHub:

```r
devtools::install_github("Wirepullerrr/finalproject")
data("waterborne", package = "finalproject")
```

The [project website](https://wirepullerrr.github.io/finalproject/) is generated using pkgdown and hosted on GitHub Pages.

## AI Usage

Model: GPT-6.2.

Prompts:

How can I choose statistical models that are appropriate for my research questions?

How can I use interactive plots and dynamic tables to help readers explore the results themselves?

How can I organize the README so that readers can understand the main findings without reading all the vignettes?

I also used Claude Opus 5.5 to redesign the homepage and generate custom CSS and JavaScript to improve the website's layout and visual presentation. "How can I improve the homepage design to make the research findings more visually appealing and easier to explore?"

What I learned: One thing I learned from this project is that choosing a statistical model requires more than just comparing p-values. It is also important to consider the assumptions of each model and whether the results make sense in the context of the research question. I also wanted my visualizations to help readers explore the data and draw their own conclusions.

More details about AI usage are included in the individual vignettes.
