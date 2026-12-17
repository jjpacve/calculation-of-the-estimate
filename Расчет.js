"use strict";

// Дроби сохраняют точные пороги и округление баллов вверх.
class Fraction {
    constructor(numerator, denominator = 1n) {
        this.numerator = numerator;
        this.denominator = denominator;
    }

    add(other) {
        return new Fraction(
            this.numerator * other.denominator + other.numerator * this.denominator,
            this.denominator * other.denominator,
        );
    }

    subtract(other) {
        return this.add(other.scale(-1n));
    }

    scale(numerator, denominator = 1n) {
        return new Fraction(this.numerator * numerator, this.denominator * denominator);
    }

    divide(other) {
        return this.scale(other.denominator, other.numerator);
    }

    compare(other) {
        return this.numerator * other.denominator - other.numerator * this.denominator;
    }

    ceil() {
        const quotient = this.numerator / this.denominator;
        return this.numerator % this.denominator > 0n ? quotient + 1n : quotient;
    }
}

const zero = new Fraction(0n);
const foWeight = 25n;
const sorWeight = 25n;
const sochWeight = 50n;
const halfYearFoWeight = 50n;
const halfYearSorWeight = 50n;
const gradeTargets = { 3: new Fraction(40n), 4: new Fraction(65n), 5: new Fraction(85n) };

const element = (id) => document.getElementById(id);

function decimal(text) {
    const normalized = text.trim().replace(",", ".");
    if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(normalized)) return null;

    const [whole, fractional = ""] = normalized.split(".");
    return new Fraction(BigInt(whole + fractional), 10n ** BigInt(fractional.length));
}

function readNumber(id) {
    return decimal(element(id).value);
}

function readCount(text) {
    const trimmed = text.trim();
    return /^\d+$/.test(trimmed) ? BigInt(trimmed) : null;
}

function inRange(value, limit) {
    return value !== null && value.numerator >= 0n && value.compare(new Fraction(limit)) <= 0n;
}

function positiveInteger(value) {
    return value !== null && value.numerator > 0n && value.numerator % value.denominator === 0n;
}

function formatFraction(value, digits = 6, roundUp = false) {
    const unit = 10n ** BigInt(digits);
    const negative = value.numerator < 0n;
    const magnitude = value.scale(negative ? -unit : unit);
    const scaled = roundUp ? magnitude.ceil() : magnitude.numerator / magnitude.denominator;
    const fraction = (scaled % unit).toString().padStart(digits, "0").replace(/0+$/, "");
    const sign = negative && scaled !== 0n ? "−" : "";
    return `${sign}${scaled / unit}${fraction ? `,${fraction}` : ""}`;
}

function roundNonnegative(value, digits) {
    const unit = 10n ** BigInt(digits);
    const { numerator, denominator } = value.scale(unit);
    return new Fraction((2n * numerator + denominator) / (2n * denominator), unit);
}

function minimumSochPoints(missing, maximum) {
    if (missing.compare(new Fraction(sochWeight)) > 0n) return null;
    if (missing.numerator <= 0n) return 0n;
    return missing.scale(maximum.numerator, maximum.denominator * sochWeight).ceil();
}

function scoreContribution(points, maximum, weight) {
    if (!maximum || maximum.numerator <= 0n || !points || points.numerator < 0n || points.compare(maximum) > 0n) {
        return null;
    }
    return points.divide(maximum).scale(weight);
}

function validateScores(pointsId, maximumId, { label, optional = false, wholeMaximum = false }) {
    const maximumField = element(maximumId);
    const maximum = decimal(maximumField.value);
    if ((!optional || maximumField.value.trim()) &&
        (!maximum || maximum.numerator <= 0n || (wholeMaximum && !positiveInteger(maximum)))) {
        const expected = wholeMaximum ? "целым числом больше нуля" : "числом больше нуля";
        return { field: maximumField, message: `Введи максимум баллов за ${label} ${expected}.` };
    }

    const pointsField = element(pointsId);
    const points = decimal(pointsField.value);
    if ((!optional || pointsField.value.trim()) &&
        (!points || points.numerator < 0n || (maximum && points.compare(maximum) > 0n))) {
        return { field: pointsField, message: `Введи набранные баллы за ${label} от 0 до максимума.` };
    }

    return { points, maximum };
}

function showResult(id, message, field = null) {
    const result = element(id);
    result.textContent = message;
    result.toggleAttribute("data-error", field !== null);
    if (field) {
        field.setAttribute("aria-invalid", "true");
        field.focus();
    }
}

// Дневник меняет только шкалу ввода. Итоговые веса четверти всегда 25 / 25 / 50.
let journalScale = 25n;

function readQuarterContribution(id, weight) {
    const value = readNumber(id);
    return inRange(value, journalScale) ? value.scale(weight, journalScale) : null;
}

function convertScale(field, from, to) {
    const value = decimal(field.value);
    if (from === to || !inRange(value, from)) return;
    // При делении на 2 к десятичной дроби добавляется не больше одного знака.
    const digits = value.denominator.toString().length;
    field.value = formatFraction(value.scale(to, from), digits);
}

function updateJournal(journal) {
    const bilim = journal === "bilimclass";
    const nextScale = bilim ? 50n : 25n;
    for (const field of [element("fo"), element("sor")]) {
        convertScale(field, journalScale, nextScale);
        field.removeAttribute("aria-invalid");
    }
    journalScale = nextScale;
    for (const input of document.querySelectorAll(".journal-modes input")) {
        input.checked = input.value === journal;
    }
    const sorLabel = bilim ? "СОР из 50" : "Вклад СОР из 25";
    element("fo-label").textContent = bilim ? "ФО из 50" : "Вклад ФО из 25";
    element("sor-label").textContent = element("assessment-sor-label").textContent = sorLabel;
    element("fo").placeholder = bilim ? "Например, 41" : "Например, 20,5";
    element("sor").placeholder = bilim ? "Например, 44" : "Например, 22";
    element("quarter-hint").hidden = !bilim;
    element("sor-contribution-option").textContent = bilim ? "Из 50 в дневнике" : "Вклад из 25";
    element("assessment-hint").textContent = "Введи фактические или ожидаемые баллы. " +
        sorLabel + " и максимум СОЧ общие с режимом «СОЧ за четверть».";
    showResult("result", "");
    updateForecastMode();
}

element("soch-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const grade = element("grade").value;
    const fo = readQuarterContribution("fo", foWeight);
    const sor = readQuarterContribution("sor", sorWeight);
    const maximum = readNumber("soch-max");

    const invalidContribution = fo === null ? "fo" : sor === null ? "sor" : null;
    if (invalidContribution) {
        showResult("result", `Введи ФО и СОР числами от 0 до ${journalScale}.`, element(invalidContribution));
        return;
    }
    if (!positiveInteger(maximum)) {
        showResult("result", "Введи максимум СОЧ целым числом больше нуля.", element("soch-max"));
        return;
    }

    const missing = gradeTargets[grade].subtract(fo.add(sor));
    const needed = minimumSochPoints(missing, maximum);
    const message = needed === null
        ? `На ${grade} не хватит даже максимума за СОЧ.`
        : `На ${grade} нужно набрать минимум ${needed} из ${maximum.ceil()} баллов.`;
    showResult("result", message);
});

function updateTargetMode() {
    const halfYear = element("half-year-mode").checked;
    element("quarter-target-panel").hidden = halfYear;
    element("half-year-target-panel").hidden = !halfYear;
}

element("target-modes").addEventListener("change", updateTargetMode);
updateTargetMode();

const halfYearForm = element("half-year-form");
const halfYearCount = element("half-year-count");
const halfYearAssessments = [...halfYearForm.querySelectorAll(".half-year-assessment")].map((group) => {
    const [maximum, points] = group.querySelectorAll("input");
    return { group, maximum, points };
});

function updateHalfYearAssessments() {
    const count = Number(halfYearCount.value);
    for (const [index, { group, points }] of halfYearAssessments.entries()) {
        group.hidden = group.disabled = index >= count;
        if (points) {
            points.disabled = index >= count - 1;
            points.closest(".field").hidden = points.disabled;
        }
    }
}

halfYearCount.addEventListener("change", () => {
    updateHalfYearAssessments();
    for (const field of halfYearForm.querySelectorAll("[aria-invalid]")) field.removeAttribute("aria-invalid");
    showResult("half-year-result", "");
});
updateHalfYearAssessments();

halfYearForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const output = "half-year-result";
    const foId = "half-year-fo";
    const fo = readNumber(foId);
    if (!inRange(fo, halfYearFoWeight)) {
        showResult(output, "Введи вклад ФО числом от 0 до 50.", element(foId));
        return;
    }

    const count = Number(halfYearCount.value);
    let earnedPoints = zero;
    let earlierMaximum = zero;
    for (const [index, { points, maximum }] of halfYearAssessments.slice(0, count - 1).entries()) {
        const score = validateScores(points.id, maximum.id, { label: `СОР № ${index + 1}`, wholeMaximum: true });
        if (score.field) {
            showResult(output, score.message, score.field);
            return;
        }
        earnedPoints = earnedPoints.add(score.points);
        earlierMaximum = earlierMaximum.add(score.maximum);
    }

    const label = `СОР № ${count}`;
    const { maximum: finalField } = halfYearAssessments[count - 1];
    const lastMaximum = readNumber(finalField.id);
    if (!positiveInteger(lastMaximum)) {
        showResult(output, `Введи максимум баллов за ${label} целым числом больше нуля.`, finalField);
        return;
    }

    const grade = element("half-year-grade").value;
    const totalMaximum = earlierMaximum.add(lastMaximum);
    // Считаем требуемую сумму баллов за все СОР, затем вычитаем уже набранные.
    const missing = gradeTargets[grade].subtract(fo)
        .scale(totalMaximum.numerator, totalMaximum.denominator * halfYearSorWeight)
        .subtract(earnedPoints);
    const needed = missing.numerator <= 0n ? 0n : missing.ceil();
    const limit = lastMaximum.ceil();
    const message = needed > limit
        ? `Для оценки «${grade}» за полугодие не хватит даже максимума за ${label}.`
        : `Для оценки «${grade}» за полугодие нужно минимум ${needed} из ${limit} баллов за ${label}.`;
    showResult(output, message);
});

element("sor-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const score = validateScores("sor-score", "sor-score-max", { label: "СОР" });
    if (score.field) {
        showResult("sor-result", score.message, score.field);
        return;
    }

    // Релиз округляет процент до 10 знаков перед сравнением с порогами СОР.
    const percentage = scoreContribution(score.points, score.maximum, 100n);
    const rounded = roundNonnegative(percentage, 10);
    const grade = [85n, 65n, 45n].findIndex((cutoff) => rounded.compare(new Fraction(cutoff)) >= 0n);
    showResult("sor-result", `${formatFraction(rounded, 10)}%. Оценка за СОР — ${grade === -1 ? 2 : 5 - grade}.`);
});

for (const [formId, outputId] of [
    ["soch-form", "result"],
    ["half-year-form", "half-year-result"],
    ["sor-form", "sor-result"],
]) {
    element(formId).addEventListener("input", (event) => {
        event.target.removeAttribute("aria-invalid");
        showResult(outputId, "");
    });
}

let assessment = { sorMode: "contribution", sorPoints: "", sorMaximum: "", sochPoints: "" };

function getAssessmentContributions() {
    const sor = assessment.sorMode === "points"
        ? scoreContribution(decimal(assessment.sorPoints), decimal(assessment.sorMaximum), sorWeight)
        : readQuarterContribution("sor", sorWeight);

    const enteredSochMaximum = readNumber("soch-max");
    const sochMaximum = positiveInteger(enteredSochMaximum) ? enteredSochMaximum : null;
    const soch = scoreContribution(decimal(assessment.sochPoints), sochMaximum, sochWeight);
    return { sor, soch, sochMaximum };
}

function minimumNewMarks(requiredFo, currentFo, count, newMarkWeight) {
    const shortfall = requiredFo.subtract(currentFo);
    if (shortfall.numerator <= 0n) return 0n;

    // После k новых ФО среднее достигает порога, когда k перекрывает текущий дефицит.
    const headroom = newMarkWeight.subtract(requiredFo);
    if (count === 0n) return headroom.numerator >= 0n ? 1n : null;
    if (headroom.numerator <= 0n) return null;
    return shortfall.scale(count).divide(headroom).ceil();
}

function startForecast(currentFo, count, requiredFo, weight) {
    const scenarios = [9n, 10n].map((mark) => {
        const markWeight = new Fraction(weight * mark, 10n);
        const nextFo = currentFo.scale(count).add(markWeight).scale(1n, count + 1n);
        return { markWeight, nextFo, missing: requiredFo.subtract(nextFo) };
    });

    const rows = [];
    const addRow = (label, cell) => rows.push([label, ...scenarios.map(cell)]);
    addRow("Вклад ФО после одной оценки", ({ nextFo }) => `${formatFraction(nextFo)} из ${weight}`);
    addRow("Изменение вклада ФО", ({ nextFo }) => {
        const delta = nextFo.subtract(currentFo);
        const value = formatFraction(delta);
        const sign = delta.numerator > 0n && value !== "0" ? "+" : "";
        return `${sign}${value} п. п.`;
    });
    return { rows, addRow };
}

function addOutcomeRows(addRow, combined, requiredFo, currentFo, count) {
    addRow("Итог после одной ФО", ({ nextFo }) => `${formatFraction(combined.add(nextFo))}%`);
    addRow("Хватит одной ФО?", ({ missing }) => missing.numerator <= 0n ? "Да" : "Нет");
    addRow("Минимум новых ФО", ({ markWeight }) => {
        const needed = minimumNewMarks(requiredFo, currentFo, count, markWeight);
        if (needed === null) return "Цель недостижима";
        return needed === 0n ? "0 (цель достигнута)" : String(needed);
    });
}

function addContributionRow(addRow, label, ceiling, displayScale = ceiling) {
    addRow(label, ({ missing }) => {
        if (missing.compare(new Fraction(ceiling)) > 0n) return "Не хватит максимума";
        const needed = missing.numerator <= 0n ? zero : missing.scale(displayScale, ceiling);
        return `${formatFraction(needed, 6, true)} из ${displayScale}`;
    });
}

function forecastRows(currentFo, count, target, { sor, soch, sochMaximum }) {
    const combined = (sor ?? zero).add(soch ?? zero);
    const requiredFo = target.subtract(combined);
    const { rows, addRow } = startForecast(currentFo, count, requiredFo, foWeight);
    if (journalScale !== foWeight) {
        addRow("ФО в дневнике после одной оценки", ({ nextFo }) =>
            `${formatFraction(nextFo.scale(journalScale, foWeight))} из ${journalScale}`);
    }

    if (sor !== null && soch !== null) {
        addOutcomeRows(addRow, combined, requiredFo, currentFo, count);
        return { rows, summary: `Вклад СОР и СОЧ — ${formatFraction(combined)} из 75.` };
    }

    if (sor !== null) {
        addContributionRow(addRow, "Нужно от СОЧ", sochWeight);
    } else if (soch !== null) {
        const label = journalScale === sorWeight ? "Нужно от СОР" : "Нужно от СОР в дневнике";
        addContributionRow(addRow, label, sorWeight, journalScale);
    } else {
        addContributionRow(addRow, "Нужно от СОР и СОЧ", sorWeight + sochWeight);
    }

    if (sor !== null && sochMaximum !== null) {
        addRow("Минимум целых баллов за СОЧ", ({ missing }) => {
            const needed = minimumSochPoints(missing, sochMaximum);
            return needed === null ? "Не хватит максимума" : `${needed} из ${sochMaximum.ceil()}`;
        });
    }

    return { rows, summary: "В таблице — требования после одной ФО. Введи баллы СОР и СОЧ, чтобы увидеть итог и минимум новых ФО." };
}

const forecastSorCount = element("forecast-sor-count");
const forecastSors = [...document.querySelectorAll(".forecast-sor")].map((group, index) => {
    const [maximum, points] = group.querySelectorAll("input");
    return { group, maximum, points, number: index + 1 };
});

function updateForecastSors() {
    const count = Number(forecastSorCount.value);
    for (const { group, number } of forecastSors) group.hidden = group.disabled = number > count;
}

// Читает СОР полугодия: написанные работы дают баллы, ненаписанные — только максимум.
function readHalfYearSors() {
    const active = forecastSors.slice(0, Number(forecastSorCount.value));
    for (const { maximum, points } of forecastSors) {
        maximum.removeAttribute("aria-invalid");
        points.removeAttribute("aria-invalid");
    }

    let earned = zero;
    let earnedMaximum = zero;
    let remainingMaximum = zero;
    let allMaximums = true;
    const remaining = [];
    for (const { maximum, points, number } of active) {
        const label = `СОР № ${number}`;
        const score = validateScores(points.id, maximum.id, { label, optional: true, wholeMaximum: true });
        if (score.field) return { error: score.message, field: score.field };
        if (score.points !== null && score.maximum === null) {
            return { error: `Введи максимум баллов за ${label} целым числом больше нуля.`, field: maximum };
        }

        if (score.points !== null) {
            earned = earned.add(score.points);
            earnedMaximum = earnedMaximum.add(score.maximum);
            continue;
        }
        remaining.push(number);
        if (score.maximum === null) allMaximums = false;
        else remainingMaximum = remainingMaximum.add(score.maximum);
    }

    const totalMaximum = allMaximums ? earnedMaximum.add(remainingMaximum) : null;
    const contribution = remaining.length === 0
        ? earned.divide(earnedMaximum).scale(halfYearSorWeight)
        : null;
    return { earned, earnedMaximum, remaining, remainingMaximum, totalMaximum, contribution };
}

function halfYearForecastRows(currentFo, count, target, sors) {
    const { earned, earnedMaximum, remaining, remainingMaximum, totalMaximum, contribution } = sors;
    const requiredFo = target.subtract(contribution ?? zero);
    const { rows, addRow } = startForecast(currentFo, count, requiredFo, halfYearFoWeight);

    if (contribution !== null) {
        addOutcomeRows(addRow, contribution, requiredFo, currentFo, count);
        return {
            rows,
            summary: `СОР: ${formatFraction(earned)} из ${formatFraction(earnedMaximum)} баллов, вклад — ${formatFraction(contribution)} из 50.`,
        };
    }

    addContributionRow(addRow, "Нужно от СОР", halfYearSorWeight);

    const names = remaining.length === 1 ? `СОР № ${remaining[0]}` : `оставшиеся СОР (№ ${remaining.join(", ")})`;
    if (totalMaximum !== null) {
        const limit = remainingMaximum.ceil();
        addRow(`Минимум баллов за ${names}`, ({ missing }) => {
            // Как в «Целевом балле»: нужная сумма баллов всех СОР минус уже набранные.
            const points = missing.scale(totalMaximum.numerator, totalMaximum.denominator * halfYearSorWeight).subtract(earned);
            const needed = points.numerator <= 0n ? 0n : points.ceil();
            return needed > limit ? "Не хватит максимума" : `${needed} из ${limit}`;
        });
    }

    const written = earnedMaximum.numerator > 0n
        ? `За написанные СОР набрано ${formatFraction(earned)} из ${formatFraction(earnedMaximum)}. `
        : "";
    const advice = totalMaximum === null
        ? "Введи максимумы всех СОР, чтобы увидеть нужные баллы."
        : "Введи баллы всех СОР, чтобы увидеть итог и минимум новых ФО.";
    return { rows, summary: `${written}В таблице — требования после одной ФО. ${advice}` };
}

function forecastHalfYear() {
    return element("forecast-half-year-mode").checked;
}

function updateForecastMode() {
    const halfYear = forecastHalfYear();
    element("forecast-half-year-sors").hidden = !halfYear;
    element("forecast-quarter-actions").hidden = halfYear;
    element("forecast-journal").hidden = halfYear;
    element("forecast-journal-hint").hidden = halfYear || journalScale === foWeight;
    element("forecast-period").textContent = halfYear ? "полугодие" : "четверть";
    element("forecast-grade-label").textContent = halfYear ? "Цель за полугодие" : "Цель за четверть";
    const scaleField = element("forecast-scale");
    const ownScale = scaleField.options[0];
    const oldScale = BigInt(ownScale.value);
    const newScale = halfYear ? halfYearFoWeight : journalScale;
    ownScale.value = String(newScale);
    ownScale.textContent = `из ${newScale}`;
    if (scaleField.selectedIndex === 0) convertScale(element("forecast-fo"), oldScale, newScale);
    updateForecast();
}

function updateForecast() {
    const halfYear = forecastHalfYear();
    const weight = halfYear ? halfYearFoWeight : foWeight;
    const countField = element("forecast-count");
    const countText = countField.value.trim();
    const count = readCount(countText);
    const first = count === 0n;
    const foField = element("forecast-fo");
    const scaleField = element("forecast-scale");
    const approximate = element("forecast-approximate");
    foField.disabled = scaleField.disabled = approximate.disabled = first;

    const status = element("forecast-status");
    const report = element("forecast-report");
    const foScale = BigInt(scaleField.value);
    const fo = readNumber("forecast-fo");
    const needsFo = count !== null && !first && !inRange(fo, foScale);
    const invalidCount = count === null && countText !== "";
    const invalidFo = needsFo && foField.value.trim() !== "";
    countField.setAttribute("aria-invalid", String(invalidCount));
    foField.setAttribute("aria-invalid", String(invalidFo));
    status.toggleAttribute("data-error", invalidCount || invalidFo);

    if (count === null) {
        status.textContent = invalidCount
            ? "Количество ФО должно быть целым числом от 0."
            : "Введи количество ФО для прогноза.";
        report.hidden = true;
        return;
    }
    if (needsFo) {
        status.textContent = `Введи текущий процент ФО от 0 до ${foScale}.`;
        report.hidden = true;
        return;
    }

    const sors = halfYear ? readHalfYearSors() : null;
    if (sors?.error) {
        sors.field.setAttribute("aria-invalid", "true");
        status.toggleAttribute("data-error", true);
        status.textContent = sors.error;
        report.hidden = true;
        return;
    }

    const currentFo = first ? zero : fo.scale(weight, foScale);
    const target = gradeTargets[element("forecast-grade").value];
    status.textContent = first
        ? "ФО пока нет. Прогноз рассчитан для первой оценки."
        : `Средний балл ФО — ${formatFraction(currentFo.scale(10n, weight))} из 10.${approximate.checked ? " Приблизительный прогноз." : ""}`;

    const { rows, summary } = halfYear
        ? halfYearForecastRows(currentFo, count, target, sors)
        : forecastRows(currentFo, count, target, getAssessmentContributions());
    element("forecast-summary").textContent = summary;
    element("forecast-rows").replaceChildren(...rows.map(([label, ...values]) => {
        const row = document.createElement("tr");
        const heading = document.createElement("th");
        heading.scope = "row";
        heading.textContent = label;
        row.append(heading);
        for (const value of values) {
            const cell = document.createElement("td");
            cell.textContent = value;
            row.append(cell);
        }
        return row;
    }));
    report.hidden = false;
}

element("forecast-inputs").addEventListener("input", updateForecast);
forecastSorCount.addEventListener("change", () => {
    updateForecastSors();
    updateForecast();
});
element("forecast-modes").addEventListener("change", updateForecastMode);
for (const group of document.querySelectorAll(".journal-modes")) {
    group.addEventListener("change", (event) => updateJournal(event.target.value));
}
updateForecastSors();
updateJournal(document.querySelector("#target-journal input:checked").value);

const dialog = element("assessment-dialog");
const sorMode = element("sor-mode");

function setAssessmentMode() {
    const usePoints = sorMode.value === "points";
    element("contribution-field").hidden = usePoints;
    element("sor-points-fields").hidden = !usePoints;
    const sorScore = validateScores("sor-score", "sor-score-max", { label: "СОР" });
    element("copy-sor").disabled = Boolean(sorScore.field);
}

element("edit-assessments").addEventListener("click", () => {
    sorMode.value = assessment.sorMode;
    element("assessment-sor").value = element("sor").value;
    element("assessment-sor-points").value = assessment.sorPoints;
    element("assessment-sor-max").value = assessment.sorMaximum;
    element("assessment-soch-points").value = assessment.sochPoints;
    element("assessment-soch-max").value = element("soch-max").value;
    for (const field of dialog.querySelectorAll("[aria-invalid]")) field.removeAttribute("aria-invalid");
    showResult("assessment-error", "");
    setAssessmentMode();
    dialog.showModal();
});

sorMode.addEventListener("change", setAssessmentMode);
element("cancel-assessments").addEventListener("click", () => dialog.close());

element("assessment-form").addEventListener("input", (event) => {
    event.target.removeAttribute("aria-invalid");
    showResult("assessment-error", "");
});

element("copy-sor").addEventListener("click", () => {
    element("assessment-sor-points").value = element("sor-score").value;
    element("assessment-sor-max").value = element("sor-score-max").value;
    element("assessment-sor-points").removeAttribute("aria-invalid");
    element("assessment-sor-max").removeAttribute("aria-invalid");
    showResult("assessment-error", "");
});

element("assessment-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const contributionField = element("assessment-sor");
    if (sorMode.value === "points") {
        const sor = validateScores("assessment-sor-points", "assessment-sor-max", { label: "СОР", optional: true });
        if (sor.field) {
            showResult("assessment-error", sor.message, sor.field);
            return;
        }
    } else if (contributionField.value.trim() && !inRange(decimal(contributionField.value), journalScale)) {
        showResult("assessment-error", `Введи СОР от 0 до ${journalScale}.`, contributionField);
        return;
    }

    const soch = validateScores("assessment-soch-points", "assessment-soch-max", {
        label: "СОЧ", optional: true, wholeMaximum: true,
    });
    if (soch.field) {
        showResult("assessment-error", soch.message, soch.field);
        return;
    }

    assessment = {
        sorMode: sorMode.value,
        sorPoints: element("assessment-sor-points").value,
        sorMaximum: element("assessment-sor-max").value,
        sochPoints: element("assessment-soch-points").value,
    };
    element("sor").value = contributionField.value;
    element("soch-max").value = element("assessment-soch-max").value;
    element("sor").removeAttribute("aria-invalid");
    element("soch-max").removeAttribute("aria-invalid");
    showResult("result", "");
    dialog.close();
    updateForecast();
});

const classForm = element("class-form");
const classResults = element("class-results");
const classMethod = element("class-method");

function formatClassMetric(numerator, denominator) {
    return formatFraction(roundNonnegative(new Fraction(numerator, denominator), 2), 2);
}

classForm.addEventListener("input", (event) => {
    event.target.removeAttribute("aria-invalid");
    showResult("class-error", "");
    classResults.hidden = true;
    classMethod.hidden = true;
});

classForm.addEventListener("submit", (event) => {
    event.preventDefault();
    classResults.hidden = true;
    classMethod.hidden = true;
    for (const field of classForm.querySelectorAll("[aria-invalid]")) field.removeAttribute("aria-invalid");

    const totalField = element("class-total");
    const total = readCount(totalField.value);
    if (total === null || total === 0n) {
        showResult("class-error", "Введи количество учащихся целым числом больше нуля.", totalField);
        return;
    }

    const gradeFields = ["class-fives", "class-fours", "class-threes", "class-twos", "class-ungraded"].map(element);
    const counts = gradeFields.map((field) => readCount(field.value.trim() || "0"));
    const invalid = counts.indexOf(null);
    if (invalid !== -1) {
        showResult("class-error", "Количество в каждой категории должно быть целым числом от 0.", gradeFields[invalid]);
        return;
    }

    const [fives, fours, threes, twos, ungraded] = counts;
    const passing = fives + fours + threes;
    const graded = passing + twos;
    const entered = graded + ungraded;
    if (entered !== total) {
        showResult("class-error", `Сумма оценок и «н/а» должна равняться числу учащихся. Сейчас учтено ${entered} из ${total}.`, totalField);
        return;
    }

    const attainment = 100n * fives + 64n * fours + 36n * threes + 16n * twos + 7n * ungraded;
    const gradeSum = 5n * fives + 4n * fours + 3n * threes + 2n * twos;
    element("class-pass-rate").textContent = `${formatClassMetric(passing * 100n, total)}%`;
    element("class-quality").textContent = `${formatClassMetric((fives + fours) * 100n, total)}%`;
    element("class-attainment").textContent = `${formatClassMetric(attainment, total)}%`;
    element("class-average").textContent = graded === 0n ? "Нет оценок" : formatClassMetric(gradeSum, graded);

    showResult("class-error", "");
    classResults.hidden = false;
    classMethod.hidden = false;
});

const tabList = document.querySelector('[role="tablist"]');
const tabs = [...tabList.querySelectorAll('[role="tab"]')];

function activateTab(selected) {
    for (const tab of tabs) {
        const active = tab === selected;
        tab.setAttribute("aria-selected", String(active));
        tab.tabIndex = active ? 0 : -1;
        element(tab.getAttribute("aria-controls")).hidden = !active;
    }
    if (selected.id === "tab-forecast") updateForecast();
}

tabs.forEach((tab, index) => {
    tab.addEventListener("click", (event) => {
        tabList.toggleAttribute("data-pointer-motion", event.detail > 0);
        activateTab(tab);
    });
    tab.addEventListener("keydown", (event) => {
        const destinations = {
            ArrowLeft: (index + tabs.length - 1) % tabs.length,
            ArrowRight: (index + 1) % tabs.length,
            Home: 0,
            End: tabs.length - 1,
        };
        const next = tabs[destinations[event.key]];
        if (!next) return;
        event.preventDefault();
        tabList.removeAttribute("data-pointer-motion");
        activateTab(next);
        next.focus();
    });
});
