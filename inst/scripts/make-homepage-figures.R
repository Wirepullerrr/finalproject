# Run from the finalproject repository root.
# Recreate the two homepage figures from the same data and model definitions
# used in the vignettes, without relying on the RStudio global workspace.
stopifnot(file.exists("DESCRIPTION"), dir.exists("vignettes"))
library(dplyr)
library(ggplot2)
dir.create("man/figures", recursive = TRUE, showWarnings = FALSE)

# Study 1: adjusted and sensitivity models.
data("NHANES", package = "NHANES")
nh <- NHANES |>
  filter(Age >= 20) |>
  select(ID, Age, Gender, BMI, SleepHrsNight, BPSysAve) |>
  filter(if_all(everything(), ~ !is.na(.x)))
nh_restricted <- filter(nh, between(SleepHrsNight, 4, 10))
nh_unique <- distinct(nh, ID, .keep_all = TRUE)
stopifnot(nrow(nh) == 6902, nrow(nh_restricted) == 6798,
          nrow(nh_unique) == 4412)
fit <- function(d) lm(BPSysAve ~ SleepHrsNight + Age + Gender + BMI, data = d)
m1 <- fit(nh)
m2 <- fit(nh_restricted)
m3 <- fit(nh_unique)
coef_row <- function(m, v, name) {
  term <- "SleepHrsNight"
  b <- unname(coef(m)[term])
  se <- sqrt(v[term, term])
  data.frame(Model = name, Estimate = b, Lower = b - 1.96 * se,
             Upper = b + 1.96 * se)
}
nh_result <- bind_rows(
  coef_row(m1, sandwich::vcovCL(m1, cluster = nh$ID), "Primary adjusted model"),
  coef_row(m2, sandwich::vcovCL(m2, cluster = nh_restricted$ID), "Sleep 4–10 hours"),
  coef_row(m3, sandwich::vcovHC(m3, type = "HC3"), "One record per ID")
) |>
  mutate(Model = factor(Model, levels = rev(Model)))

p_nh <- ggplot(nh_result, aes(y = Model, x = Estimate)) +
  geom_vline(xintercept = 0, linetype = "dashed", color = "grey55") +
  geom_segment(aes(x = Lower, xend = Upper, yend = Model),
               linewidth = 1, color = "#3478A4") +
  geom_point(size = 3.5, color = "#174969") +
  labs(title = "A modest association, sensitive to sample choice",
       subtitle = "NHANES | Adjusted estimates and approximate robust 95% CIs",
       x = "SBP difference (mmHg per additional hour of sleep)", y = NULL) +
  theme_minimal(base_size = 12) +
  theme(panel.grid.major.y = element_blank(), panel.grid.minor = element_blank(),
        plot.title = element_text(face = "bold"), plot.title.position = "plot")

ggsave("man/figures/nhanes-overview.png", p_nh, width = 8, height = 3.6,
       dpi = 160, bg = "white")

# Study 2: compare the mean with and without the largest reported outbreak.
data("waterborne", package = "finalproject")
field <- function(key) vapply(waterborne, function(r) {
  x <- r[[key]]
  if (length(x) == 0L) return(NA_character_)
  stopifnot(length(x) == 1L)
  as.character(x)
}, character(1))
wb <- data.frame(ID = field(":id"), Mode = field("primary_mode"),
                 Month = field("month"), Illnesses = field("illnesses")) |>
  filter(trimws(Mode) == "Water") |>
  mutate(Month = as.numeric(Month), Illnesses = as.numeric(Illnesses)) |>
  filter(Month %in% 1:12, is.finite(Illnesses), Illnesses >= 0,
         Illnesses == floor(Illnesses)) |>
  mutate(Season = if_else(Month %in% 6:8, "Summer", "Other seasons"))
stopifnot(nrow(wb) == 3106, !anyDuplicated(wb$ID), max(wb$Illnesses) == 403000)
wb_restricted <- filter(wb, ID != wb$ID[which.max(wb$Illnesses)])
wb_result <- bind_rows(mutate(wb, Sample = "All reports"),
                       mutate(wb_restricted, Sample = "Exclude largest outbreak")) |>
  group_by(Sample, Season) |>
  summarise(Mean = mean(Illnesses), .groups = "drop") |>
  mutate(Sample = factor(Sample, levels = c("All reports", "Exclude largest outbreak")),
         Season = factor(Season, levels = c("Summer", "Other seasons")))
p_wb <- ggplot(wb_result, aes(x = Sample, y = Mean, fill = Season)) +
  geom_col(position = position_dodge(width = 0.72), width = 0.65) +
  geom_text(aes(label = sprintf("%.1f", Mean)),
            position = position_dodge(width = 0.72), vjust = -0.45, size = 4) +
  scale_fill_manual(values = c("Summer" = "#D38A2C", "Other seasons" = "#3478A4")) +
  scale_y_continuous(expand = expansion(mult = c(0, 0.15))) +
  labs(title = "One outbreak reverses the seasonal comparison",
       subtitle = "CDC waterborne reports | Descriptive means, 1971–2023",
       x = NULL, y = "Mean illnesses per outbreak", fill = NULL) +
  theme_minimal(base_size = 12) +
  theme(panel.grid.major.x = element_blank(), panel.grid.minor = element_blank(),
        legend.position = "top", plot.title = element_text(face = "bold"),
        plot.title.position = "plot")

ggsave("man/figures/waterborne-overview.png", p_wb, width = 8, height = 4.4,
       dpi = 160, bg = "white")
print(nh_result)
print(wb_result)
message("Homepage figures saved in man/figures/")
