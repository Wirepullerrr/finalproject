# Seasonal and Regional Patterns in Waterborne Outbreaks

## Abstract

Waterborne outbreaks are an important public health concern, but
outbreak frequency and outbreak size describe different aspects of the
surveillance data. I analyzed 3,106 waterborne outbreak records from
1971–2023 in the CDC dataset distributed with the course package. Summer
accounted for 47.9% of reports and had a median of 12 reported illnesses
per outbreak, compared with 7 in other seasons. However, mean outbreak
size was lower in summer (92.9 versus 319.0). A single 1993 Wisconsin
outbreak with an estimated 403,000 illnesses accounted for 61.6% of the
total reported illness count. Excluding that record increased the
unadjusted summer-to-other-seasons mean ratio from 0.29 to 1.33. After
adjustment for region, reporting period and exposure category, the ratio
changed from 0.30 (95% CI 0.06–1.48) to 1.41 (0.91–2.16). All four
robust confidence intervals included one. The findings illustrate how
outbreak size, surveillance limitations and extreme observations can
change the interpretation of seasonal patterns.

## Introduction

Waterborne disease imposes a substantial health and economic burden in
the United States (Collier et al., 2021). Outbreak surveillance provides
a way to explore the distribution of reported events by time, location
and exposure. I am interested in whether seasonal patterns are similar
when measured by the number of outbreak reports, the total number of
reported illnesses, or the typical size of an outbreak.

**Research question:** Among reported waterborne outbreaks, are those
beginning in June–August associated with a higher mean reported illness
count per outbreak than those beginning in other months?

The primary outcome is the reported illness count per outbreak record.
Frequency, total illness count, median size and regional differences are
secondary descriptive outcomes. These are associations within
surveillance reports, not estimates of population-level incidence or
causal effects of season.

## Data provenance and variables

I use the frozen `waterborne` object supplied by the BST260 project
template, rather than querying a changing online dataset during
rendering. It originates from the CDC National Outbreak Reporting System
(NORS), which includes historical waterborne outbreak surveillance
(WBDOSS). The [September 23 BST260
lecture](https://vjcitn.github.io/2026vjc/slides/prob/20-sep23-cards-cdc.html#exploring-the-us-cdc-api)
shows the API endpoint
`https://data.cdc.gov/api/v3/views/5xkq-dg7x/query.json`. The [CDC
dataset and field
documentation](https://data.cdc.gov/Foodborne-Waterborne-and-Related-Diseases/NORS/5xkq-dg7x/about_data)
and [NORS surveillance guidance](https://www.cdc.gov/nors/data/) provide
further context. The course snapshot contains 66,713 records across
several transmission modes. Its waterborne subset covers 1971–2023. The
exact download timestamp for the course snapshot was not established;
the API row timestamps are not treated as download dates.

| Variable | Meaning and role |
|----|----|
| `:id` | API row identifier; used to check duplicate records |
| `year`, `month` | Year and month of earliest reported illness onset; used to define season |
| `state` | Reporting location, including states, territories and multistate events |
| `primary_mode` | Transmission category; restrict to `Water` |
| `illnesses` | Estimated primary illness count, including probable and laboratory-confirmed cases; primary outcome |
| `water_exposure` | Exposure category; grouped for adjusted analyses |
| `water_type`, `etiology`, `setting` | Additional characteristics of reports |
| `hospitalizations`, `deaths` | Secondary severity fields; examined for missingness only |

The unit of analysis is one outbreak report. Unique API row IDs
establish that there are no duplicate row identifiers, but cannot
independently prove that every report is a distinct epidemiological
event. Waterborne events include chemical exposures as well as
infections.

## Data engineering and quality

Show R code

``` r

library(dplyr)
```

    Warning: package 'dplyr' was built under R version 4.6.2

    Attaching package: 'dplyr'

    The following objects are masked from 'package:stats':

        filter, lag

    The following objects are masked from 'package:base':

        intersect, setdiff, setequal, union

Show R code

``` r

library(ggplot2)
```

    Warning: package 'ggplot2' was built under R version 4.6.2

Show R code

``` r

library(plotly)
```

    Warning: package 'plotly' was built under R version 4.6.2

    Attaching package: 'plotly'

    The following object is masked from 'package:ggplot2':

        last_plot

    The following object is masked from 'package:stats':

        filter

    The following object is masked from 'package:graphics':

        layout

Show R code

``` r

library(sandwich)
```

    Warning: package 'sandwich' was built under R version 4.6.2

Show R code

``` r

library(lmtest)
```

    Warning: package 'lmtest' was built under R version 4.6.2

    Loading required package: zoo

    Warning: package 'zoo' was built under R version 4.6.2

    Attaching package: 'zoo'

    The following objects are masked from 'package:base':

        as.Date, as.Date.numeric

Show R code

``` r

data("waterborne", package = "finalproject")

# Extract one scalar per record, preserving missing fields as NA.
extract_field <- function(records, field) {
  vapply(records, function(record) {
    value <- record[[field]]
    if (length(value) == 0L) return(NA_character_)
    stopifnot(length(value) == 1L)
    as.character(value)
  }, character(1))
}

fields <- c(ID = ":id", Year = "year", Month = "month", State = "state",
            Mode = "primary_mode", Illnesses = "illnesses",
            Hospitalizations = "hospitalizations", Deaths = "deaths",
            Etiology = "etiology", EtiologyStatus = "etiology_status",
            Setting = "setting", WaterExposure = "water_exposure",
            WaterType = "water_type")
cdc_raw <- as.data.frame(lapply(fields, function(f) extract_field(waterborne, f)),
                         stringsAsFactors = FALSE)
stopifnot(!anyNA(cdc_raw$ID), !anyDuplicated(cdc_raw$ID))
cdc_water_raw <- filter(cdc_raw, trimws(Mode) == "Water")
num_vars <- c("Year", "Month", "Illnesses", "Hospitalizations", "Deaths")
for (v in num_vars) {
  x <- cdc_water_raw[[v]]
  stopifnot(!any(!is.na(x) & is.na(suppressWarnings(as.numeric(x)))))
}
cdc_water <- cdc_water_raw |>
  mutate(across(all_of(num_vars), as.numeric))

region_lookup <- data.frame(State = c(state.name, "District of Columbia"),
                            Region = c(as.character(state.region), "South"))
cdc_clean <- cdc_water |>
  mutate(Season = case_when(
    Month %in% c(12, 1, 2) ~ "Winter",
    Month %in% 3:5 ~ "Spring",
    Month %in% 6:8 ~ "Summer",
    Month %in% 9:11 ~ "Fall",
    TRUE ~ NA_character_),
    Season = factor(Season, levels = c("Winter", "Spring", "Summer", "Fall")),
    Summer = factor(if_else(Season == "Summer", "Summer", "Other"),
                    levels = c("Other", "Summer")),
    ExposureGroup = case_when(
      WaterExposure == "Drinking water" ~ "Drinking",
      WaterExposure == "Recreational water -- treated" ~ "Treated recreational",
      WaterExposure == "Recreational water -- untreated" ~ "Untreated recreational",
      TRUE ~ "Other or mixed"),
    Period = if_else(Year < 2009, "1971-2008", "2009-2023")) |>
  left_join(region_lookup, by = "State") |>
  mutate(Region = coalesce(Region, "Other or unmatched")) |>
  filter(!is.na(Season), is.finite(Illnesses), Illnesses >= 0,
         Illnesses == floor(Illnesses))
stopifnot(all(is.finite(cdc_clean$Year)))

flow <- data.frame(Stage = c("All transmission modes", "Waterborne records",
                            "Valid season and illness count"),
                   Records = c(nrow(cdc_raw), nrow(cdc_water), nrow(cdc_clean)))
knitr::kable(flow, caption = "Selection of outbreak reports")
```

| Stage                          | Records |
|:-------------------------------|--------:|
| All transmission modes         |   66713 |
| Waterborne records             |    3106 |
| Valid season and illness count |    3106 |

Selection of outbreak reports {.table .caption-top}

The extraction function converts the variable-length list records into a
rectangular table. I retain all waterborne reports with a valid season
and a nonnegative integer illness count. No waterborne record was
excluded by these criteria in the course snapshot. For regional analysis
I use the R state-region lookup, with DC assigned to the South and
nonmatching locations retained as a separate group. R’s North Central
category is the Midwest. Multiple or less common exposure labels are
retained in an `Other or mixed` category rather than assigned to a
single exposure.

Show R code

``` r

missing_table <- data.frame(Variable = names(cdc_water),
                            Missing = colSums(is.na(cdc_water)),
                            Percent = 100 * colMeans(is.na(cdc_water))) |>
  arrange(desc(Percent))
knitr::kable(missing_table, digits = 2, row.names = FALSE)
```

| Variable         | Missing | Percent |
|:-----------------|--------:|--------:|
| Hospitalizations |     868 |   27.95 |
| WaterType        |     376 |   12.11 |
| Deaths           |     303 |    9.76 |
| Etiology         |      76 |    2.45 |
| EtiologyStatus   |      76 |    2.45 |
| Setting          |      34 |    1.09 |
| ID               |       0 |    0.00 |
| Year             |       0 |    0.00 |
| Month            |       0 |    0.00 |
| State            |       0 |    0.00 |
| Mode             |       0 |    0.00 |
| Illnesses        |       0 |    0.00 |
| WaterExposure    |       0 |    0.00 |

Show R code

``` r

ggplot(filter(missing_table, Missing > 0),
       aes(reorder(Variable, Percent), Percent)) +
  geom_col(fill = "#4477AA", width = .7) + coord_flip() +
  labs(x = NULL, y = "Missing (%)", title = "Missing fields in waterborne reports") +
  theme_minimal()
```

![](waterborne-analysis_files/figure-html/missing-data-1.png)

Illness count, onset month and year are complete in the waterborne
subset. Hospitalization counts are missing in 27.95% of records and
death counts in 9.76%. These missing values are not replaced by zeros.
The absence of missing values in an outcome field does not establish
that all illness counts are accurate or that all outbreaks were
reported. Text labels such as `Unknown` are separate from explicit NA
values.

## Descriptive statistics

Show R code

``` r

season_colors <- c(Winter = "#4477AA", Spring = "#228833",
                   Summer = "#EEAA33", Fall = "#BB6644")
season_stats <- function(dat) {
  dat |>
    group_by(Season) |>
    summarise(Outbreaks = n(), Total_Illnesses = sum(Illnesses),
              Mean_Illnesses = mean(Illnesses), Median_Illnesses = median(Illnesses),
              SD_Illnesses = sd(Illnesses), Max_Illnesses = max(Illnesses),
              .groups = "drop")
}
season_summary <- season_stats(cdc_clean)
knitr::kable(season_summary, digits = 1)
```

| Season | Outbreaks | Total_Illnesses | Mean_Illnesses | Median_Illnesses | SD_Illnesses | Max_Illnesses |
|:---|---:|---:|---:|---:|---:|---:|
| Winter | 431 | 34266 | 79.5 | 6 | 658.2 | 13000 |
| Spring | 663 | 448878 | 677.0 | 7 | 15652.4 | 403000 |
| Summer | 1487 | 138172 | 92.9 | 12 | 535.8 | 11400 |
| Fall | 525 | 33277 | 63.4 | 6 | 365.2 | 5000 |

Show R code

``` r

knitr::kable(data.frame(Statistic = c("Minimum", "Q1", "Median", "Mean", "Q3", "Maximum"),
                        Illnesses = unname(c(min(cdc_clean$Illnesses),
                        quantile(cdc_clean$Illnesses, .25), median(cdc_clean$Illnesses),
                        mean(cdc_clean$Illnesses), quantile(cdc_clean$Illnesses, .75),
                        max(cdc_clean$Illnesses)))), digits = 1)
```

| Statistic | Illnesses |
|:----------|----------:|
| Minimum   |       2.0 |
| Q1        |       3.0 |
| Median    |       9.0 |
| Mean      |     210.8 |
| Q3        |      31.0 |
| Maximum   |  403000.0 |

Summer has the most reports, and its median outbreak size is also the
highest. Spring, in contrast, has the largest arithmetic mean and total
illness count. The overall median is 9 illnesses and the mean is 210.8,
indicating a strongly right-skewed distribution.

Show R code

``` r

p_size <- ggplot(cdc_clean, aes(Illnesses)) +
  geom_histogram(bins = 45, fill = "#4477AA", color = "white") +
  scale_x_log10(labels = scales::label_comma()) +
  labs(title = "Distribution of waterborne outbreak size", x = "Reported illnesses (log scale)",
       y = "Outbreak reports") + theme_minimal()
p_size
```

![](waterborne-analysis_files/figure-html/size-distribution-1.png)

Show R code

``` r

ggplot(cdc_clean, aes(Season, Illnesses, fill = Season)) +
  geom_boxplot(alpha = .8) + scale_y_log10(labels = scales::label_comma()) +
  scale_fill_manual(values = season_colors) +
  labs(title = "Outbreak size by season", x = NULL, y = "Reported illnesses (log scale)") +
  theme_minimal() + theme(legend.position = "none")
```

![](waterborne-analysis_files/figure-html/size-distribution-2.png)

The logarithmic axes make the many small outbreaks visible alongside
extreme counts. Boxplot outliers are defined on the transformed scale.
They are not automatically excluded from the analysis.

### Interactive seasonal metric explorer

Use the dropdown to switch between four measures. A different measure
can change which season ranks highest.

Show R code

``` r

metric_cols <- c("Outbreaks", "Total_Illnesses", "Mean_Illnesses", "Median_Illnesses")
metric_labels <- c("Outbreak reports", "Total reported illnesses",
                   "Mean illnesses per outbreak", "Median illnesses per outbreak")
metric_buttons <- function(labels, n, axis = "yaxis") {
  lapply(seq_len(n), function(i) {
    update_layout <- list()
    update_layout[[axis]] <- list(title = labels[i], autorange = TRUE)
    list(method = "update", label = labels[i],
         args = list(list(visible = seq_len(n) == i), update_layout))
  })
}
season_widget <- plot_ly()
for (i in seq_along(metric_cols)) {
  season_widget <- add_bars(season_widget, x = as.character(season_summary$Season),
    y = season_summary[[metric_cols[i]]], name = metric_labels[i],
    marker = list(color = unname(season_colors[as.character(season_summary$Season)])),
    text = paste0(metric_labels[i], ": ", format(round(season_summary[[metric_cols[i]]], 1), big.mark = ",", trim = TRUE)),
    hovertemplate = "%{x}<br>%{text}<extra></extra>", visible = i == 1)
}
season_widget |> layout(showlegend = FALSE, margin = list(t = 65),
  xaxis = list(title = "Season", categoryorder = "array", categoryarray = names(season_colors)),
  yaxis = list(title = metric_labels[1], rangemode = "tozero"),
  updatemenus = list(list(x = 0, y = 1.18, xanchor = "left", buttons = metric_buttons(metric_labels, 4))))
```

## Temporal and regional patterns

### Interactive year-by-month heatmap

Show R code

``` r

heat_data <- cdc_clean |> count(Year, Month, name = "Outbreaks")
years <- seq(min(cdc_clean$Year), max(cdc_clean$Year))
heat_data <- expand.grid(Year = years, Month = 1:12) |>
  left_join(heat_data, by = c("Year", "Month")) |>
  mutate(Outbreaks = coalesce(Outbreaks, 0L))
heat_z <- matrix(0, nrow = length(years), ncol = 12)
heat_z[cbind(match(heat_data$Year, years), heat_data$Month)] <- heat_data$Outbreaks
plot_ly(x = month.abb, y = years, z = heat_z, type = "heatmap",
        colorscale = "Viridis", colorbar = list(title = "Reports"),
        hovertemplate = "%{x} %{y}<br>Reports: %{z}<extra></extra>") |>
  layout(xaxis = list(title = "Month", categoryorder = "array", categoryarray = month.abb),
         yaxis = list(title = "Year"), margin = list(l = 65), height = 500)
```

    Warning: Specifying width/height in layout() is now deprecated.
    Please specify in ggplotly() or plot_ly()

The heatmap shows the concentration of reports in June–August,
particularly in more recent years. July has the highest total number of
reports (624). A zero cell means zero reports in this snapshot, not
necessarily zero actual outbreaks. The transition to NORS in 2009 and
other changes in surveillance and reporting complicate comparisons
across years.

### Exposure composition

Show R code

``` r

exposure_summary <- cdc_clean |>
  count(ExposureGroup, Summer, name = "Reports") |>
  group_by(ExposureGroup) |>
  mutate(Percent = 100 * Reports / sum(Reports)) |>
  ungroup()
knitr::kable(exposure_summary, digits = 1)
```

| ExposureGroup          | Summer | Reports | Percent |
|:-----------------------|:-------|--------:|--------:|
| Drinking               | Other  |     747 |    59.5 |
| Drinking               | Summer |     509 |    40.5 |
| Other or mixed         | Other  |     228 |    56.4 |
| Other or mixed         | Summer |     176 |    43.6 |
| Treated recreational   | Other  |     589 |    54.3 |
| Treated recreational   | Summer |     496 |    45.7 |
| Untreated recreational | Other  |      55 |    15.2 |
| Untreated recreational | Summer |     306 |    84.8 |

Show R code

``` r

ggplot(exposure_summary, aes(ExposureGroup, Percent, fill = Summer)) +
  geom_col(position = "stack") + coord_flip() +
  scale_fill_manual(values = c(Other = "#4477AA", Summer = "#EEAA33")) +
  labs(x = NULL, y = "Share of reports within exposure category (%)", fill = "Season group") +
  theme_minimal()
```

![](waterborne-analysis_files/figure-html/exposure-1.png)

Approximately 84.8% of reports classified solely as untreated
recreational water exposures occur during summer. This pattern motivates
exploring exposure category in the adjusted model. Exposure may also lie
on pathways linking season to outbreak size, so adjusting for it changes
the interpretation of the association rather than establishing a causal
effect.

### Interactive US state map

Select a metric and hover over a state to view its statistics. This map
covers the 50 states and DC only; multistate records and other
jurisdictions remain in the overall analysis and table below. Raw counts
are not population-standardized. A state without a matching report is
shown with zero reports and an undefined mean rather than a mean of
zero. The Plotly geographic basemap may require internet access.

Show R code

``` r

state_codes <- data.frame(State = c(state.name, "District of Columbia"),
                          Code = c(state.abb, "DC"))
state_stats <- cdc_clean |>
  group_by(State) |>
  summarise(Outbreaks = n(), Total_Illnesses = sum(Illnesses),
            Mean_Illnesses = mean(Illnesses), .groups = "drop")
map_data <- state_codes |>
  left_join(state_stats, by = "State") |>
  mutate(Outbreaks = coalesce(Outbreaks, 0L), Total_Illnesses = coalesce(Total_Illnesses, 0))
map_labels <- metric_labels[1:3]
map_hover <- paste0(map_data$State, "<br>Reports: ", map_data$Outbreaks,
                    "<br>Total illnesses: ", format(map_data$Total_Illnesses, big.mark = ",", trim = TRUE),
                    "<br>Mean: ", ifelse(is.na(map_data$Mean_Illnesses), "NA", round(map_data$Mean_Illnesses, 1)))
map_widget <- plot_ly()
for (i in 1:3) {
  map_widget <- add_trace(map_widget, type = "choropleth", locationmode = "USA-states",
    locations = map_data$Code, z = map_data[[metric_cols[i]]], text = map_hover,
    hoverinfo = "text", colorscale = "Blues", colorbar = list(title = map_labels[i]),
    visible = i == 1, name = map_labels[i])
}
map_buttons <- lapply(1:3, function(i) list(method = "restyle", label = map_labels[i],
                                             args = list("visible", as.list(seq_len(3) == i))))
map_widget |> layout(geo = list(scope = "usa"), showlegend = FALSE,
  margin = list(t = 65, l = 0, r = 0),
  updatemenus = list(list(x = 0, y = 1.12, xanchor = "left", buttons = map_buttons)))
```

Show R code

``` r

DT::datatable(state_stats, rownames = FALSE, filter = "top",
              options = list(pageLength = 8, scrollX = TRUE)) |>
  DT::formatRound("Mean_Illnesses", 1)
```

## The impact of an extreme outbreak

Show R code

``` r

largest <- cdc_clean[which.max(cdc_clean$Illnesses), , drop = FALSE]
cdc_without_largest <- filter(cdc_clean, ID != largest$ID)
knitr::kable(largest |> select(Year, Month, State, Illnesses, Etiology, WaterExposure, WaterType))
```

|  | Year | Month | State | Illnesses | Etiology | WaterExposure | WaterType |
|:---|---:|---:|:---|---:|:---|:---|:---|
| 872 | 1993 | 3 | Wisconsin | 403000 | Cryptosporidium parvum | Drinking water | Community |

The maximum record is a March 1993 Wisconsin community drinking-water
outbreak, classified in the dataset as *Cryptosporidium parvum*. Its
characteristics match the Milwaukee outbreak investigated by Mac Kenzie
et al. (1994), who estimated approximately 403,000 illnesses. The course
lecture also identifies this record. The city is not specified in the
dataset itself. This one record contributes 61.6% of the total illness
count in the analyzed data. This number is an estimate, not a count of
individually confirmed cases.

I retain the event in the primary analysis because it is a meaningful
historical observation. I then repeat the comparison without it to
examine sensitivity, not to select a more favorable result.

### Interactive extreme outbreak impact explorer

Toggle the analysis sample. Both bars use the same horizontal scale
within each comparison; the axis automatically rescales after a toggle.
Hover to inspect the exact mean, median, and sample size. The mean ratio
in the heading is recalculated from the chosen sample.

Show R code

``` r

summer_stats <- function(dat) {
  dat |> group_by(Summer) |>
    summarise(Reports = n(), Total = sum(Illnesses), Mean = mean(Illnesses),
              Median = median(Illnesses), Variance = var(Illnesses), .groups = "drop")
}
impact_views <- list(summer_stats(cdc_clean), summer_stats(cdc_without_largest))
impact_labels <- c("Include all outbreaks", "Exclude largest outbreak")
impact_titles <- vapply(seq_along(impact_views), function(i) {
  d <- impact_views[[i]]
  ratio <- d$Mean[d$Summer == "Summer"] / d$Mean[d$Summer == "Other"]
  paste0(impact_labels[i], " | Summer / Other mean ratio = ", sprintf("%.3f", ratio))
}, character(1))
impact_widget <- plot_ly()
for (i in seq_along(impact_views)) {
  d <- impact_views[[i]]
  impact_widget <- add_bars(impact_widget, x = d$Mean, y = as.character(d$Summer),
    orientation = "h", marker = list(color = c("#4477AA", "#EEAA33")),
    name = impact_labels[i], visible = i == 1,
    text = paste0("Reports: ", d$Reports, "<br>Median: ", d$Median,
                  "<br>Mean: ", sprintf("%.2f", d$Mean)),
    hovertemplate = "%{y}<br>%{text}<extra></extra>")
}
impact_buttons <- lapply(1:2, function(i) list(method = "update", label = impact_labels[i],
  args = list(list(visible = c(i == 1, i == 2)),
              list(title = list(text = impact_titles[i]), xaxis = list(autorange = TRUE,
                   rangemode = "tozero", title = "Mean reported illnesses per outbreak")))))
impact_widget |> layout(title = list(text = impact_titles[1], font = list(size = 14)),
  showlegend = FALSE, margin = list(t = 100, l = 75),
  xaxis = list(title = "Mean reported illnesses per outbreak", rangemode = "tozero"),
  yaxis = list(title = "", categoryorder = "array", categoryarray = c("Other", "Summer")),
  updatemenus = list(list(x = 0, y = 1.25, xanchor = "left", buttons = impact_buttons)))
```

Show R code

``` r

impact_table <- bind_rows(mutate(impact_views[[1]], Sample = "All reports"),
                          mutate(impact_views[[2]], Sample = "Exclude largest")) |>
  select(Sample, everything())
knitr::kable(impact_table, digits = 2)
```

| Sample          | Summer | Reports |  Total |   Mean | Median |     Variance |
|:----------------|:-------|--------:|-------:|-------:|-------:|-------------:|
| All reports     | Other  |    1619 | 516421 | 318.98 |      7 | 100487191\.8 |
| All reports     | Summer |    1487 | 138172 |  92.92 |     12 |     287100.8 |
| Exclude largest | Other  |    1618 | 113421 |  70.10 |      7 |     207823.8 |
| Exclude largest | Summer |    1487 | 138172 |  92.92 |     12 |     287100.8 |

The other-season mean decreases from 319.0 to 70.1 after excluding the
largest report, while the summer mean remains 92.9. The descriptive
comparison therefore reverses direction. The other-season median remains
7 in both analyses, compared with 12 in summer. This illustrates the
difference between an arithmetic mean, which is sensitive to extreme
values, and a median, which is more resistant to them. Neither measure
is automatically the better public health outcome: large outbreaks
matter for aggregate burden, whereas the median describes a typical
report.

## Statistical modeling

I model the expected illness count per report using a Poisson log-link
mean model. The observed variance is much larger than the mean, so I use
HC0 sandwich standard errors rather than the usual Poisson model-based
standard errors. The exponentiated coefficient for summer is a mean
ratio, not a population incidence rate ratio. No person-time or
population offset is available or appropriate for the stated per-report
outcome.

The adjusted model includes region, reporting period (1971–2008 versus
2009–2023) and exposure category. The 2009 division reflects the
transition to NORS, but cannot account for all changes in surveillance.
I repeat both models after removing the largest report. The confidence
intervals use an approximate normal distribution and assume independent
reports for the sandwich calculation.

Show R code

``` r

cdc_model1 <- glm(Illnesses ~ Summer, family = poisson(link = "log"), data = cdc_clean)
cdc_model2 <- glm(Illnesses ~ Summer + Region + Period + ExposureGroup,
                  family = poisson(link = "log"), data = cdc_clean)
cdc_model3 <- glm(Illnesses ~ Summer, family = poisson(link = "log"), data = cdc_without_largest)
cdc_model4 <- glm(Illnesses ~ Summer + Region + Period + ExposureGroup,
                  family = poisson(link = "log"), data = cdc_without_largest)
models <- list(cdc_model1, cdc_model2, cdc_model3, cdc_model4)
stopifnot(all(vapply(models, function(m) isTRUE(m$converged), logical(1))))
extract_ratio <- function(model, label) {
  result <- coeftest(model, vcov. = vcovHC(model, type = "HC0"), df = Inf)
  beta <- result["SummerSummer", 1]
  se <- result["SummerSummer", 2]
  data.frame(Model = label, N = nobs(model), Mean_Ratio = exp(beta),
             Lower_CI = exp(beta - 1.96 * se), Upper_CI = exp(beta + 1.96 * se),
             P_value = result["SummerSummer", 4])
}
model_labels <- c("Unadjusted", "Adjusted", "Exclude largest", "Adjusted, exclude largest")
cdc_model_results <- bind_rows(Map(extract_ratio, models, model_labels))
knitr::kable(cdc_model_results, digits = 4)
```

| Model                     |    N | Mean_Ratio | Lower_CI | Upper_CI | P_value |
|:--------------------------|-----:|-----------:|---------:|---------:|--------:|
| Unadjusted                | 3106 |     0.2913 |   0.0613 |   1.3837 |  0.1208 |
| Adjusted                  | 3106 |     0.3029 |   0.0620 |   1.4810 |  0.1402 |
| Exclude largest           | 3105 |     1.3255 |   0.8610 |   2.0408 |  0.2005 |
| Adjusted, exclude largest | 3105 |     1.4063 |   0.9140 |   2.1637 |  0.1209 |

In preliminary interactive R analysis I also tried negative binomial
regression. The adjusted fit generated a divergence warning followed by
a nonfinite-value error in the fitting routine. I therefore did not
include negative binomial results in the final model comparison or
repeatedly modify the model to obtain a favorable result. This failed
exploratory fit is documented here rather than executed during every
website build. The reason for the failure was not fully established.

### Interactive regression robustness explorer

Toggle the traces using the legend to compare full-sample and
sensitivity estimates. Hover to see the model, estimate, confidence
interval and p-value. The vertical line at one represents equal expected
mean counts.

Show R code

``` r

forest <- cdc_model_results |>
  mutate(Sample = rep(c("Full dataset", "Exclude largest"), each = 2),
         Hover = paste0(Model, "<br>N: ", N,
                        "<br>Mean ratio: ", sprintf("%.3f", Mean_Ratio),
                        "<br>95% CI: ", sprintf("%.3f", Lower_CI), " to ", sprintf("%.3f", Upper_CI),
                        "<br>p = ", sprintf("%.4f", P_value)))
forest_widget <- plot_ly()
for (sample_name in unique(forest$Sample)) {
  d <- filter(forest, Sample == sample_name)
  forest_widget <- add_markers(forest_widget, x = d$Mean_Ratio, y = d$Model,
    name = sample_name, text = d$Hover, hoverinfo = "text",
    marker = list(size = 11, color = if (sample_name == "Full dataset") "#4477AA" else "#BB6644"),
    error_x = list(type = "data", symmetric = FALSE, array = d$Upper_CI - d$Mean_Ratio,
                   arrayminus = d$Mean_Ratio - d$Lower_CI, visible = TRUE))
}
forest_widget |> layout(xaxis = list(type = "log", title = "Summer / other seasons mean ratio (log scale)"),
  yaxis = list(title = "", categoryorder = "array", categoryarray = rev(model_labels)),
  shapes = list(list(type = "line", x0 = 1, x1 = 1, y0 = 0, y1 = 1, xref = "x", yref = "paper",
                     line = list(dash = "dash", color = "gray"))),
  margin = list(l = 175, t = 30), legend = list(orientation = "h", y = -0.24))
```

The adjusted mean ratio is 0.303 in the full sample and 1.406 after
excluding the largest event. The direction changes, but all four 95%
intervals contain one. This is not evidence that the two seasons have
exactly equal mean sizes; rather, the data and modeling approach do not
provide precise evidence about the direction or size of the mean
association. The wide intervals and high sensitivity are important
findings in their own right.

## Explore individual outbreak reports

The searchable table allows readers to filter by location, season, year,
illness count or exposure and inspect the observations behind the
summaries. It contains outbreak-level public records only, not
individual patient data.

Show R code

``` r

outbreak_table <- cdc_clean |>
  select(Year, Month, State, Season, Illnesses, Etiology, WaterExposure) |>
  arrange(desc(Illnesses))
DT::datatable(outbreak_table, rownames = FALSE, filter = "top",
              options = list(pageLength = 10, lengthMenu = c(10, 25, 50), scrollX = TRUE,
                             order = list(list(4, "desc"))))
```

## Discussion and limitations

Three findings stand out. First, summer accounts for almost half of
reports, and the median outbreak size is larger than in other seasons.
Second, comparisons of mean outbreak size are highly sensitive to the
1993 Wisconsin event, which contributes most of the total illness count.
Third, the exposure composition differs across seasons, especially for
untreated recreational water. The results highlight the importance of
choosing and explaining a metric before interpreting surveillance
summaries.

There are several limitations. Reporting is voluntary and incomplete,
and reporting systems and practices have evolved since 1971. The dataset
does not include denominators for population, water exposure, or
person-time, so neither the map nor the seasonal frequencies measure
individual risk. Reported illness counts are sometimes estimates with
their own measurement uncertainty, which the regression does not
propagate. Reports may be related across locations or time, and HC0
standard errors do not account for such clustering. The extreme
observation can influence both the estimated coefficients and the
estimated sampling variance; robust standard errors do not eliminate
that issue. Regional and exposure categories are coarse and the
observational analysis does not establish causal effects. Results after
excluding the largest report address a modified sample and should not be
generalized to all outbreaks. Future work could examine
exposure-specific seasonal patterns with finer temporal adjustment,
investigate reporting completeness, and account for correlated reports
and uncertainty in outbreak-size estimates.

## References

- Collier, S. A., et al. (2021). Estimate of burden and direct
  healthcare cost of infectious waterborne disease in the United States.
  *Emerging Infectious Diseases*, 27(1), 140–149. [DOI:
  10.3201/eid2701.190676](https://doi.org/10.3201/eid2701.190676).
- Mac Kenzie, W. R., et al. (1994). A massive outbreak in Milwaukee of
  cryptosporidium infection transmitted through the public water supply.
  *New England Journal of Medicine*, 331, 161–167. [DOI:
  10.1056/NEJM199407213310304](https://doi.org/10.1056/NEJM199407213310304).
- CDC. [National Outbreak Reporting System data and
  limitations](https://www.cdc.gov/nors/data/).
- CDC. [NORS public dataset and field
  definitions](https://data.cdc.gov/Foodborne-Waterborne-and-Related-Diseases/NORS/5xkq-dg7x/about_data).
- Carey, V. (2026). [BST260: Cards/CDC API, September
  23](https://vjcitn.github.io/2026vjc/slides/prob/20-sep23-cards-cdc.html#exploring-the-us-cdc-api).

## AI usage disclosure

Model: GPT-6.2

Prompts:

How can I design a project that meets the course requirements and
matches my interests?

How can I create interactive plots and dynamic tables to present my
results?

Why am I getting an error when fitting the negative binomial regression
model?

How should I interpret and compare the results of the four regression
models?

What I learned: I learned how to troubleshoot regression models, compare
different modeling approaches, and interpret statistical results. I also
learned how to use interactive visualizations and dynamic tables to make
the results easier to explore and understand.

I ran the analyses in RStudio and included the code needed to reproduce
the results.

## Reproducibility

Show R code

``` r

sessionInfo()
```

    R version 4.6.1 (2026-06-24 ucrt)
    Platform: x86_64-w64-mingw32/x64
    Running under: Windows 11 x64 (build 26300)

    Matrix products: default
      LAPACK version 3.12.1

    locale:
    [1] LC_COLLATE=English_United States.utf8
    [2] LC_CTYPE=English_United States.utf8
    [3] LC_MONETARY=English_United States.utf8
    [4] LC_NUMERIC=C
    [5] LC_TIME=English_United States.utf8

    time zone: America/New_York
    tzcode source: internal

    attached base packages:
    [1] stats     graphics  grDevices utils     datasets  methods   base

    other attached packages:
    [1] lmtest_0.9-40  zoo_1.9-1      sandwich_3.1-3 plotly_4.12.1  ggplot2_4.0.4
    [6] dplyr_1.2.1

    loaded via a namespace (and not attached):
     [1] gtable_0.3.6        jsonlite_2.0.0      compiler_4.6.1
     [4] tidyselect_1.2.1    jquerylib_0.1.4     tidyr_1.3.2
     [7] scales_1.4.0        yaml_2.3.12         fastmap_1.2.0
    [10] lattice_0.22-9      R6_2.6.1            labeling_0.4.3
    [13] generics_0.1.4      knitr_1.52          htmlwidgets_1.6.4
    [16] tibble_3.3.1        bslib_0.12.0        pillar_1.11.1
    [19] RColorBrewer_1.1-3  rlang_1.3.0         DT_0.34.0
    [22] cachem_1.1.0        xfun_0.60           sass_0.4.10
    [25] S7_0.2.2            otel_0.2.0          viridisLite_0.4.3
    [28] cli_3.6.6           withr_3.0.3         magrittr_2.0.5
    [31] crosstalk_1.2.2     digest_0.6.39       grid_4.6.1
    [34] rstudioapi_0.19.0   lifecycle_1.0.5     vctrs_0.7.3
    [37] evaluate_1.0.5      glue_1.8.1          data.table_1.18.6.1
    [40] farver_2.1.2        rmarkdown_2.32      purrr_1.2.2
    [43] httr_1.4.9          tools_4.6.1         pkgconfig_2.0.3
    [46] htmltools_0.5.9    
