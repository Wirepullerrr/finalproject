# Sleep Duration and Systolic Blood Pressure Among U.S. Adults

## Abstract

Sleep duration is a potentially important correlate of cardiovascular
health. Using the resampled 2009–2012 NHANES teaching dataset, this
exploratory analysis examines the association between reported sleep
duration and systolic blood pressure (SBP) among adults aged 20 years or
older. Of 7,235 eligible records, 6,902 complete records representing
4,412 distinct participant IDs were retained. Linear regression with
participant-clustered standard errors estimated a difference of −0.42
mmHg in SBP per additional hour of sleep after adjustment for age,
gender and BMI (95% CI: −0.80 to −0.05; p = 0.026). There was little
evidence for a quadratic relationship. Estimates remained negative but
their confidence intervals included zero when extreme sleep durations
were excluded or one record per ID was retained. The results suggest a
modest, sample-sensitive inverse association and do not establish a
causal effect or nationally representative inference.

## Introduction

Sleep duration has been studied in relation to cardiometabolic health.
Using the 2007–2008 NHANES survey, Grandner et al.
([2014](#ref-Grandner2014)) found associations between short sleep and
several cardiometabolic outcomes, including self-reported hypertension.
Here I focus on measured SBP as a continuous outcome in a different set
of survey years. I am also interested in whether missing data and the
resampling of participants affect the interpretation of the results.

**Research question:** Among adults aged 20 years or older in the NHANES
teaching dataset, is reported sleep duration associated with SBP after
accounting for age, gender and BMI?

## Data provenance and variables

The original National Health and Nutrition Examination Survey is
conducted by the National Center for Health Statistics (NCHS), CDC. This
analysis uses the `NHANES` dataset distributed in the R package of the
same name, based on the 2009–2010 and 2011–2012 survey cycles. The
package provides a resampled teaching dataset that accounts for the
original oversampling scheme, rather than the original survey microdata.
Repeated participant IDs are therefore expected. The unit of scientific
interest is a participant; the primary analysis retains the resampled
records and accounts for within-ID dependence in standard errors.

Data and documentation: [NHANES
package](https://cran.r-project.org/package=NHANES), [variable
definitions](https://search.r-project.org/CRAN/refmans/NHANES/html/NHANES.html),
[CDC 2009–2010 sleep
questionnaire](https://wwwn.cdc.gov/Nchs/Data/Nhanes/Public/2009/DataFiles/SLQ_F.htm),
and [CDC 2011–2012 sleep
questionnaire](https://wwwn.cdc.gov/Nchs/Data/Nhanes/Public/2011/DataFiles/SLQ_G.htm).

| Variable | Role and definition |
|----|----|
| `ID` | Participant identifier; clustering variable |
| `SleepHrsNight` | Exposure: self-reported usual nighttime sleep on weekdays/workdays, hours |
| `BPSysAve` | Outcome: average measured systolic blood pressure, mmHg |
| `Age` | Adjustment variable: age, years |
| `Gender` | Adjustment variable: demographic category as recorded in the package |
| `BMI` | Additional adjustment variable: body mass index, kg/m² |

Show R code

``` r

library(NHANES)
library(dplyr)
library(ggplot2)
library(sandwich)
library(lmtest)

data("NHANES", package = "NHANES")
vars <- c("ID", "Age", "Gender", "BMI", "SleepHrsNight", "BPSysAve")
nhanes_adults <- NHANES |>
  filter(Age >= 20) |>
  select(all_of(vars))
nhanes_clean <- nhanes_adults |>
  filter(if_all(all_of(vars), ~ !is.na(.x))) |>
  mutate(SleepGroup = factor(case_when(
    SleepHrsNight < 7 ~ "Short",
    SleepHrsNight <= 8 ~ "Typical",
    TRUE ~ "Long"
  ), levels = c("Typical", "Short", "Long")))

knitr::kable(data.frame(
  Dataset = "NHANES",
  Package_version = as.character(packageVersion("NHANES")),
  Rows = nrow(NHANES), Variables = ncol(NHANES)
))
```

| Dataset | Package_version |  Rows | Variables |
|:--------|:----------------|------:|----------:|
| NHANES  | 2.1.4           | 10000 |        77 |

## Data quality and sample selection

I restricted the data to adults aged 20 or older and used complete-case
analysis on the variables required by the models. The same complete-case
sample is used for all three primary regressions so that changes in
coefficients are not caused by changes in sample composition.

Show R code

``` r

sample_flow <- data.frame(
  Stage = c("Original records", "Adults aged 20+", "Complete adult records"),
  Records = c(nrow(NHANES), nrow(nhanes_adults), nrow(nhanes_clean)),
  Unique_IDs = c(n_distinct(NHANES$ID), n_distinct(nhanes_adults$ID),
                 n_distinct(nhanes_clean$ID))
)
knitr::kable(sample_flow)
```

| Stage                  | Records | Unique_IDs |
|:-----------------------|--------:|-----------:|
| Original records       |   10000 |       6779 |
| Adults aged 20+        |    7235 |       4654 |
| Complete adult records |    6902 |       4412 |

The complete-case restriction excludes 333 adult records and retains
95.4% of adult records. Record counts are not counts of independent
individuals.

Show R code

``` r

missing_table <- data.frame(
  Variable = vars,
  All_missing = colSums(is.na(NHANES[, vars])),
  All_percent = 100 * colMeans(is.na(NHANES[, vars])),
  Adult_missing = colSums(is.na(nhanes_adults)),
  Adult_percent = 100 * colMeans(is.na(nhanes_adults)),
  row.names = NULL
)
knitr::kable(missing_table, digits = 2)
```

| Variable      | All_missing | All_percent | Adult_missing | Adult_percent |
|:--------------|------------:|------------:|--------------:|--------------:|
| ID            |           0 |        0.00 |             0 |          0.00 |
| Age           |           0 |        0.00 |             0 |          0.00 |
| Gender        |           0 |        0.00 |             0 |          0.00 |
| BMI           |         366 |        3.66 |            63 |          0.87 |
| SleepHrsNight |        2245 |       22.45 |            17 |          0.23 |
| BPSysAve      |        1449 |       14.49 |           264 |          3.65 |

Show R code

``` r

missing_plot_data <- bind_rows(
  data.frame(Variable = vars, Sample = "All ages", Percent = missing_table$All_percent),
  data.frame(Variable = vars, Sample = "Adults only", Percent = missing_table$Adult_percent)
) |> filter(Variable %in% c("BMI", "SleepHrsNight", "BPSysAve"))

ggplot(missing_plot_data, aes(Variable, Percent, fill = Sample)) +
  geom_col(position = "dodge", width = 0.7) +
  scale_fill_manual(values = c("All ages" = "#9CA3AF", "Adults only" = "#4477AA")) +
  labs(title = "Missingness before and after adult restriction",
       x = NULL, y = "Missing records (%)", fill = NULL) +
  theme_minimal(base_size = 12)
```

![](nhanes-analysis_files/figure-html/missingness-1.png)

Sleep-duration missingness decreases from 22.45% to 0.23% after the age
restriction. This is consistent with the questionnaire’s age
eligibility: the sleep variable is documented for participants aged 16
and older. SBP and BMI missingness also decrease. Among adults, SBP has
the highest missing proportion (3.65%). Complete-case analysis is
convenient but may still introduce selection bias if missingness relates
to health status.

Show R code

``` r

selection_summary <- nhanes_adults |>
  mutate(Complete = if_else(complete.cases(nhanes_adults), "Included", "Excluded")) |>
  group_by(Complete) |>
  summarise(Records = n(), Mean_age = mean(Age),
            Female_percent = 100 * mean(Gender == "female"),
            .groups = "drop")
knitr::kable(selection_summary, digits = 2)
```

| Complete | Records | Mean_age | Female_percent |
|:---------|--------:|---------:|---------------:|
| Excluded |     333 |    47.38 |          58.86 |
| Included |    6902 |    47.16 |          50.52 |

The comparison above uses age and gender, which are observed for every
adult record. It describes selection into the analysis but cannot
establish that the remaining missing values are random.

## Descriptive statistics and visualization

For descriptive comparisons, I define short sleep as fewer than 7 hours,
typical sleep as 7–8 hours and long sleep as more than 8 hours. These
are analytical categories rather than clinical recommendations. Sleep
duration is kept continuous in the primary models.

Show R code

``` r

sleep_summary <- nhanes_clean |>
  group_by(SleepGroup) |>
  summarise(N = n(), Mean_Age = mean(Age), Mean_BMI = mean(BMI),
            Mean_SBP = mean(BPSysAve), Median_SBP = median(BPSysAve),
            SD_SBP = sd(BPSysAve), .groups = "drop") |>
  mutate(Percent = 100 * N / sum(N))
knitr::kable(sleep_summary, digits = 2)
```

| SleepGroup |    N | Mean_Age | Mean_BMI | Mean_SBP | Median_SBP | SD_SBP | Percent |
|:-----------|-----:|---------:|---------:|---------:|-----------:|-------:|--------:|
| Typical    | 3893 |    47.43 |    28.47 |   120.89 |        118 |  17.28 |   56.40 |
| Short      | 2530 |    46.27 |    29.33 |   121.57 |        120 |  16.88 |   36.66 |
| Long       |  479 |    49.66 |    28.40 |   118.74 |        117 |  16.56 |    6.94 |

The typical sleep group is the largest (3,893 records), followed by
short sleep (2,530) and long sleep (479). The short sleep group has the
highest mean BMI and mean SBP, whereas the long sleep group has the
highest mean age. The groups differ in characteristics other than sleep,
motivating covariate adjustment.

Show R code

``` r

p1 <- ggplot(nhanes_clean, aes(SleepHrsNight)) +
  geom_bar(fill = "#4477AA", color = "white") +
  scale_x_continuous(breaks = 2:12) +
  labs(title = "Distribution of sleep duration", x = "Sleep duration (hours)",
       y = "Number of records") + theme_minimal(base_size = 12)
p1
```

![](nhanes-analysis_files/figure-html/sleep-distribution-1.png)

Most observations fall between 6 and 8 hours. Very short and very long
sleep durations have relatively few records.

Show R code

``` r

p2 <- ggplot(nhanes_clean, aes(SleepGroup, BPSysAve, fill = SleepGroup)) +
  geom_boxplot(alpha = 0.8, outlier.alpha = 0.4) +
  scale_x_discrete(limits = c("Short", "Typical", "Long")) +
  scale_fill_manual(values = c("Short" = "#EE7733", "Typical" = "#4477AA", "Long" = "#228833")) +
  labs(title = "Systolic blood pressure by sleep group", x = "Sleep group",
       y = "Systolic blood pressure (mmHg)") +
  theme_minimal(base_size = 12) + theme(legend.position = "none")
p2
```

![](nhanes-analysis_files/figure-html/sbp-boxplot-1.png)

Median SBP is 120, 118 and 117 mmHg in the short, typical and long sleep
groups, respectively. The distributions overlap substantially, so sleep
category alone provides little separation between individual blood
pressure measurements.

Show R code

``` r

hourly_summary <- nhanes_clean |>
  group_by(SleepHrsNight) |>
  summarise(N = n(), Mean_SBP = mean(BPSysAve), .groups = "drop")

p3 <- ggplot(hourly_summary, aes(SleepHrsNight, Mean_SBP)) +
  geom_line(color = "#4477AA", linewidth = 0.8) +
  geom_point(aes(size = N), color = "#4477AA") +
  scale_x_continuous(breaks = 2:12) +
  labs(title = "Mean systolic blood pressure by sleep duration",
       subtitle = "Larger points represent more records",
       x = "Sleep duration (hours)", y = "Mean SBP (mmHg)", size = "Records") +
  theme_minimal(base_size = 12)
p3
```

![](nhanes-analysis_files/figure-html/hourly-summary-1.png)

The hourly means fluctuate rather than following a strictly monotone
pattern. At 2, 11 and 12 hours there are only 11, 18 and 19 records,
respectively, making those means particularly uncertain.

### Interactive sleep explorer

Use the menu to switch between all complete adult records and the two
gender categories recorded in the teaching dataset. Hover over a point
to see the unrounded mean (displayed to two decimals), number of records
and number of distinct participant IDs. Marker sizes reflect record
counts on the same scale across selections. These are unadjusted
descriptive summaries, not subgroup regression estimates; differences
between the curves do not establish effect modification. Small groups
are flagged because their means may be unstable.

Show R code

``` r

summarize_sleep <- function(dat) {
  dat |>
    group_by(SleepHrsNight) |>
    summarise(N = n(), Unique_IDs = n_distinct(ID),
              Mean_SBP = mean(BPSysAve), .groups = "drop") |>
    mutate(MarkerSize = 5 + 17 * sqrt(N / max(hourly_summary$N)),
           Hover = sprintf(paste0("Sleep: %s hours<br>Mean SBP: %.2f mmHg",
                                  "<br>Records: %s<br>Distinct IDs: %s%s"),
                           SleepHrsNight, Mean_SBP, N, Unique_IDs,
                           if_else(N < 100, "<br>Small record count: interpret cautiously", "")))
}

sleep_views <- list(
  "All adults" = summarize_sleep(nhanes_clean),
  "Female" = summarize_sleep(filter(nhanes_clean, Gender == "female")),
  "Male" = summarize_sleep(filter(nhanes_clean, Gender == "male"))
)

sleep_widget <- plotly::plot_ly()
for (i in seq_along(sleep_views)) {
  view <- sleep_views[[i]]
  sleep_widget <- plotly::add_trace(
    sleep_widget, data = view, inherit = FALSE,
    x = ~SleepHrsNight, y = ~Mean_SBP,
    type = "scatter", mode = "lines+markers",
    name = names(sleep_views)[i], visible = i == 1,
    line = list(color = "#4477AA", width = 2),
    marker = list(size = view$MarkerSize, color = "#4477AA"),
    text = ~Hover, hoverinfo = "text", showlegend = FALSE
  )
}

sleep_buttons <- lapply(seq_along(sleep_views), function(i) {
  list(label = names(sleep_views)[i], method = "restyle",
       args = list("visible", as.list(seq_along(sleep_views) == i)))
})

sleep_range <- range(unlist(lapply(sleep_views, function(x) x$Mean_SBP)))
sleep_widget <- plotly::layout(
  sleep_widget,
  xaxis = list(title = "Reported sleep (hours)", dtick = 1, range = c(1.5, 12.5)),
  yaxis = list(title = "Mean SBP (mmHg)", range = sleep_range + c(-2, 2)),
  margin = list(t = 75, b = 65, l = 75, r = 25),
  updatemenus = list(list(type = "dropdown", active = 0,
    x = 0, y = 1.15, xanchor = "left", yanchor = "top", buttons = sleep_buttons))
)
plotly::config(sleep_widget, displaylogo = FALSE, responsive = TRUE)
```

The common vertical scale makes comparisons more transparent. Use the
static figure above or the table below if interactive graphics are
unavailable.

Show R code

``` r

# Searchable table; the static plot above remains available without JavaScript.
DT::datatable(hourly_summary, rownames = FALSE,
              options = list(pageLength = 11, dom = "ft"),
              caption = "Sleep duration, record count and mean SBP") |>
  DT::formatRound("Mean_SBP", 2)
```

## Regression analysis

I fit three ordinary least squares models: (1) sleep only, (2) sleep
with age and gender, and (3) additionally including BMI. Age and gender
may be related to both sleep and blood pressure. BMI is included to
examine how additional adjustment changes the estimate; it may also lie
on a causal pathway, so the fully adjusted coefficient should not be
interpreted as a total causal effect.

All primary models use cluster-robust standard errors at the
participant-ID level because the teaching dataset repeats individuals.
Confidence intervals are calculated from the robust standard errors
using the model residual degrees of freedom, matching the coefficient
tests. These are exploratory model-based intervals, not design-based
NHANES survey intervals.

Show R code

``` r

model1 <- lm(BPSysAve ~ SleepHrsNight, data = nhanes_clean)
model2 <- lm(BPSysAve ~ SleepHrsNight + Age + Gender, data = nhanes_clean)
model3 <- lm(BPSysAve ~ SleepHrsNight + Age + Gender + BMI, data = nhanes_clean)

# Reusable function for model-based estimates and robust confidence intervals.
robust_results <- function(model, covariance, terms, label) {
  ct <- lmtest::coeftest(model, vcov. = covariance)
  ct <- ct[terms, , drop = FALSE]
  critical <- qt(0.975, df.residual(model))
  data.frame(Model = label, Term = rownames(ct), N = nobs(model),
             Estimate = unname(ct[, 1]), SE = unname(ct[, 2]),
             Lower = unname(ct[, 1] - critical * ct[, 2]),
             Upper = unname(ct[, 1] + critical * ct[, 2]),
             P = unname(ct[, 4]), row.names = NULL)
}

cluster_results <- function(model, terms, label) {
  robust_results(model, sandwich::vcovCL(model, cluster = ~ ID), terms, label)
}

continuous_results <- bind_rows(
  cluster_results(model1, "SleepHrsNight", "Unadjusted"),
  cluster_results(model2, "SleepHrsNight", "Age + gender"),
  cluster_results(model3, "SleepHrsNight", "Age + gender + BMI")
)
knitr::kable(continuous_results, digits = 4)
```

| Model              | Term          |    N | Estimate |     SE |   Lower |   Upper |      P |
|:-------------------|:--------------|-----:|---------:|-------:|--------:|--------:|-------:|
| Unadjusted         | SleepHrsNight | 6902 |  -0.3447 | 0.2123 | -0.7609 |  0.0714 | 0.1044 |
| Age + gender       | SleepHrsNight | 6902 |  -0.4981 | 0.1914 | -0.8733 | -0.1230 | 0.0093 |
| Age + gender + BMI | SleepHrsNight | 6902 |  -0.4238 | 0.1897 | -0.7956 | -0.0519 | 0.0255 |

The unadjusted estimate is −0.345 mmHg per hour (p = 0.104). After age
and gender adjustment it becomes −0.498 mmHg per hour (p = 0.009).
Additional BMI adjustment reduces the magnitude to −0.424 mmHg per hour
(p = 0.026). The estimated association is small relative to the
within-group variability in SBP.

Show R code

``` r

model_group <- lm(BPSysAve ~ SleepGroup + Age + Gender + BMI, data = nhanes_clean)
group_results <- cluster_results(model_group,
  c("SleepGroupShort", "SleepGroupLong"), "Adjusted sleep groups")
knitr::kable(group_results, digits = 4)
```

| Model | Term | N | Estimate | SE | Lower | Upper | P |
|:---|:---|---:|---:|---:|---:|---:|---:|
| Adjusted sleep groups | SleepGroupShort | 6902 | 0.8234 | 0.5656 | -0.2854 | 1.9322 | 0.1455 |
| Adjusted sleep groups | SleepGroupLong | 6902 | -2.5646 | 0.9198 | -4.3677 | -0.7614 | 0.0053 |

Compared with the typical sleep group, the adjusted short-sleep
difference is +0.82 mmHg (p = 0.145), and the long-sleep difference is
−2.56 mmHg (p = 0.005). These are secondary exploratory contrasts; no
multiplicity adjustment is applied. The long-sleep result does not
establish that longer sleep is beneficial.

## Nonlinear and sensitivity analyses

A centered quadratic term tests whether the association departs from a
linear form in this particular way. Centering at 7 hours helps
interpretation and does not change the fitted curve.

Show R code

``` r

model_quad <- lm(BPSysAve ~ I(SleepHrsNight - 7) +
                   I((SleepHrsNight - 7)^2) + Age + Gender + BMI,
                 data = nhanes_clean)
quad_results <- cluster_results(model_quad,
  c("I(SleepHrsNight - 7)", "I((SleepHrsNight - 7)^2)"), "Quadratic")
knitr::kable(quad_results, digits = 4)
```

| Model     | Term                     |    N | Estimate |     SE |   Lower |   Upper |      P |
|:----------|:-------------------------|-----:|---------:|-------:|--------:|--------:|-------:|
| Quadratic | I(SleepHrsNight - 7)     | 6902 |  -0.4324 | 0.1926 | -0.8099 | -0.0549 | 0.0248 |
| Quadratic | I((SleepHrsNight - 7)^2) | 6902 |  -0.0169 | 0.0844 | -0.1824 |  0.1485 | 0.8410 |

The squared term is approximately −0.017 (p = 0.841). There is little
evidence for a quadratic association in this model, although other
nonlinear patterns cannot be ruled out.

I then assessed sensitivity to two changes: restricting sleep to 4–10
hours, and retaining the first complete record per participant ID. The
latter changes the resampling weights, so it is a robustness check
rather than a replacement for the primary sample. HC3
heteroskedasticity-robust standard errors are used for the unique-ID
model.

Show R code

``` r

nhanes_restricted <- nhanes_clean |> filter(between(SleepHrsNight, 4, 10))
nhanes_unique <- nhanes_clean |> distinct(ID, .keep_all = TRUE)
model_restricted <- lm(BPSysAve ~ SleepHrsNight + Age + Gender + BMI,
                       data = nhanes_restricted)
model_unique <- lm(BPSysAve ~ SleepHrsNight + Age + Gender + BMI,
                   data = nhanes_unique)
sensitivity_results <- bind_rows(
  cluster_results(model_restricted, "SleepHrsNight", "Sleep 4–10 hours"),
  robust_results(model_unique, vcovHC(model_unique, type = "HC3"),
                 "SleepHrsNight", "One record per ID")
)
knitr::kable(sensitivity_results, digits = 4)
```

| Model             | Term          |    N | Estimate |     SE |   Lower |  Upper |      P |
|:------------------|:--------------|-----:|---------:|-------:|--------:|-------:|-------:|
| Sleep 4–10 hours  | SleepHrsNight | 6798 |  -0.3388 | 0.2052 | -0.7409 | 0.0634 | 0.0987 |
| One record per ID | SleepHrsNight | 4412 |  -0.3077 | 0.1800 | -0.6606 | 0.0453 | 0.0875 |

The estimate is −0.339 mmHg per hour in the restricted sample (6,798
records; p = 0.099), and −0.308 mmHg per hour in the unique-ID sample
(4,412 records; p = 0.088). The direction is consistent but the
confidence intervals include zero in both sensitivity analyses. The
evidence is therefore sensitive to the analysis sample.

Show R code

``` r

forest_data <- bind_rows(continuous_results, sensitivity_results) |>
  mutate(Model = factor(Model, levels = rev(c("Unadjusted", "Age + gender",
    "Age + gender + BMI", "Sleep 4–10 hours", "One record per ID"))),
    Analysis = if_else(Model %in% c("Sleep 4–10 hours", "One record per ID"),
                       "Sensitivity", "Primary series"))
p_forest <- ggplot(forest_data, aes(Estimate, Model, color = Analysis)) +
  geom_vline(xintercept = 0, linetype = "dashed", color = "grey50") +
  geom_segment(aes(x = Lower, xend = Upper, yend = Model), linewidth = 0.9) +
  geom_point(size = 2.8) +
  scale_color_manual(values = c("Primary series" = "#4477AA", "Sensitivity" = "#AA7744")) +
  labs(title = "Sleep duration and systolic blood pressure",
       subtitle = "Coefficient estimates with robust 95% confidence intervals",
       x = "SBP difference per additional hour of sleep (mmHg)", y = NULL, color = NULL) +
  theme_minimal(base_size = 12) + theme(legend.position = "bottom")
p_forest
```

![](nhanes-analysis_files/figure-html/coefficient-forest-1.png)

### Interactive model robustness explorer

Choose all five models, the primary model series, or the two sensitivity
checks. Hover over a point to inspect the estimated SBP difference,
robust 95% confidence interval, nominal p-value and number of records.
The horizontal scale remains fixed so the size of the association is
comparable across views. Intervals crossing zero illustrate uncertainty,
not evidence that an association is exactly zero.

Show R code

``` r

model_view <- bind_rows(continuous_results, sensitivity_results) |>
  mutate(Row = rev(seq_len(n())),
         Analysis = if_else(Row >= 3, "Primary series", "Sensitivity"),
         Hover = sprintf(paste0("%s<br>Estimate: %.3f mmHg/hour",
                                "<br>95%% CI: [%.3f, %.3f]",
                                "<br>Nominal p: %.4f<br>Records: %s"),
                         Model, Estimate, Lower, Upper, P, N))

model_widget <- plotly::plot_ly()
for (kind in c("Primary series", "Sensitivity")) {
  view <- filter(model_view, Analysis == kind)
  ink <- if (kind == "Primary series") "#4477AA" else "#AA7744"
  model_widget <- plotly::add_trace(
    model_widget, data = view, inherit = FALSE,
    x = ~Estimate, y = ~Row, type = "scatter", mode = "markers",
    name = kind, showlegend = FALSE,
    marker = list(color = ink, size = 10),
    error_x = list(type = "data", symmetric = FALSE,
                   array = view$Upper - view$Estimate,
                   arrayminus = view$Estimate - view$Lower,
                   color = ink, thickness = 2, width = 5),
    text = ~Hover, hoverinfo = "text"
  )
}

model_buttons <- list(
  list(label = "All five models", method = "restyle",
       args = list("visible", list(TRUE, TRUE))),
  list(label = "Primary model series", method = "restyle",
       args = list("visible", list(TRUE, FALSE))),
  list(label = "Sensitivity checks", method = "restyle",
       args = list("visible", list(FALSE, TRUE)))
)

model_range <- range(c(model_view$Lower, model_view$Upper, 0)) + c(-0.05, 0.05)
model_widget <- plotly::layout(
  model_widget,
  xaxis = list(title = "SBP difference per additional hour (mmHg)",
               range = model_range, zeroline = FALSE),
  yaxis = list(title = "", tickmode = "array", tickvals = model_view$Row,
               ticktext = model_view$Model, range = c(0.5, 5.5)),
  shapes = list(list(type = "line", x0 = 0, x1 = 0, y0 = 0, y1 = 1,
                     xref = "x", yref = "paper", layer = "below",
                     line = list(color = "#888888", dash = "dash", width = 1))),
  margin = list(t = 75, l = 150, r = 25, b = 65),
  updatemenus = list(list(type = "dropdown", active = 0, x = 0, y = 1.15,
    xanchor = "left", yanchor = "top", buttons = model_buttons))
)
plotly::config(model_widget, displaylogo = FALSE, responsive = TRUE)
```

Show R code

``` r

DT::datatable(
  select(model_view, Model, N, Estimate, Lower, Upper, P),
  rownames = FALSE, filter = "top",
  colnames = c("Model", "Records", "Estimate", "95% CI lower", "95% CI upper", "p-value"),
  options = list(dom = "ft", paging = FALSE, scrollX = TRUE),
  caption = "Filter or sort the five continuous-sleep models"
) |> DT::formatRound(c("Estimate", "Lower", "Upper", "P"), 4)
```

All estimates are calculated from the R models above. The widgets change
the presentation of existing results rather than refitting models or
selecting a preferred result by its p-value.

## Model diagnostics

Show R code

``` r

old_par <- par(mfrow = c(2, 2))
plot(model3)
```

![](nhanes-analysis_files/figure-html/diagnostics-1.png)

Show R code

``` r

par(old_par)
```

The residual plot is approximately centered on zero but shows some
structure. The Q-Q plot has a noticeable departure in the upper tail,
and the scale-location plot suggests increasing residual variance with
fitted SBP. A few observations have higher leverage or large residuals.
These features motivate robust standard errors; they do not by
themselves justify removing records. Robust standard errors also do not
correct model misspecification or omitted variables.

## Discussion and limitations

The analysis suggests a small inverse relationship between reported
sleep duration and measured SBP in the resampled NHANES teaching data.
Adjustment for demographics strengthens the inverse association, and BMI
adjustment attenuates it. The sensitivity checks are particularly
important: despite similar directions, the estimates are less precise or
smaller under alternative sample definitions. The primary nominal
p-value should therefore not be considered conclusive evidence.

The findings are subject to several limitations. First, NHANES is
cross-sectional, so temporal ordering and causality cannot be
established. Second, self-reported weekday sleep duration may not
reflect actual sleep or sleep quality. Third, socioeconomic conditions,
race/ethnicity, medication use, sleep disorders and other factors may
contribute to residual confounding. BMI may be a confounder or
intermediate variable. Fourth, complete-case selection may affect the
results even though missingness is relatively low among eligible adults.
Finally, the teaching sample was resampled; clustering repeated IDs does
not reproduce the original stratified, multistage survey design. These
exploratory estimates should not be used as nationally representative
clinical or policy conclusions. A follow-up study could use the original
CDC files, survey weights, strata and primary sampling units, with
additional prespecified covariates.

## Conclusion

The primary adjusted model estimates about 0.42 mmHg lower SBP per
additional reported hour of sleep. However, both sample sensitivity
analyses include zero in their confidence intervals. The overall
evidence supports a cautious interpretation of a modest inverse
association rather than a strong or causal conclusion. Restricting to
the intended adult population also substantially reduces apparent
missingness, illustrating why survey eligibility and data provenance
matter.

## AI usage disclosure

I used GPT-6.2 to help develop the project idea, debug R code, and
diagnostic plots.

My prompts included requests for feasible research questions using
course-approved datasets and help interpreting results from RStudio
screenshots. I also asked how to create interactive plots that allow
readers to explore the data dynamically.

Through this process, I gained a better understanding of model
selection, regression diagnostics, and how to present statistical
findings clearly.

## References

Grandner, Michael A., Subhajit Chakravorty, Michael L. Perlis, Linden
Oliver, and Indira Gurubhagavatula. 2014. “Habitual Sleep Duration
Associated with Self-Reported and Objectively Determined Cardiometabolic
Risk Factors.” *Sleep Medicine* 15 (1): 42–50.
<https://doi.org/10.1016/j.sleep.2013.09.012>.
