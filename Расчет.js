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

element("soch-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const grade = element("grade").value;
    const fo = readNumber("fo");
    const sor = readNumber("sor");
    const maximum = readNumber("soch-max");

    const invalidContribution = !inRange(fo, foWeight) ? "fo" : !inRange(sor, sorWeight) ? "sor" : null;
    if (invalidContribution) {
        showResult("result", "Введи ФО и СОР числами от 0 до 25.", element(invalidContribution));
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
    const enteredSor = readNumber("sor");
    const sor = assessment.sorMode === "points"
        ? scoreContribution(decimal(assessment.sorPoints), decimal(assessment.sorMaximum), sorWeight)
        : inRange(enteredSor, sorWeight) ? enteredSor : null;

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

function forecastRows(currentFo, count, target, { sor, soch, sochMaximum }) {
    const combined = (sor ?? zero).add(soch ?? zero);
    const requiredFo = target.subtract(combined);
    const scenarios = [9n, 10n].map((mark) => {
        const markWeight = new Fraction(foWeight * mark, 10n);
        const nextFo = currentFo.scale(count).add(markWeight).scale(1n, count + 1n);
        return { markWeight, nextFo, missing: requiredFo.subtract(nextFo) };
    });

    const rows = [];
    const addRow = (label, cell) => rows.push([label, ...scenarios.map(cell)]);
    addRow("Вклад ФО после одной оценки", ({ nextFo }) => `${formatFraction(nextFo)} из 25`);
    addRow("Изменение вклада ФО", ({ nextFo }) => {
        const delta = nextFo.subtract(currentFo);
        const value = formatFraction(delta);
        const sign = delta.numerator > 0n && value !== "0" ? "+" : "";
        return `${sign}${value} п. п.`;
    });

    if (sor !== null && soch !== null) {
        addRow("Итог после одной ФО", ({ nextFo }) => `${formatFraction(combined.add(nextFo))}%`);
        addRow("Хватит одной ФО?", ({ missing }) => missing.numerator <= 0n ? "Да" : "Нет");
        addRow("Минимум новых ФО", ({ markWeight }) => {
            const needed = minimumNewMarks(requiredFo, currentFo, count, markWeight);
            if (needed === null) return "Цель недостижима";
            return needed === 0n ? "0 (цель достигнута)" : String(needed);
        });
        return { rows, summary: `Вклад СОР и СОЧ — ${formatFraction(combined)} из 75.` };
    }

    const label = sor !== null ? "Нужно от СОЧ" : soch !== null ? "Нужно от СОР" : "Нужно от СОР и СОЧ";
    const ceiling = (sor === null ? sorWeight : 0n) + (soch === null ? sochWeight : 0n);
    addRow(label, ({ missing }) => {
        if (missing.compare(new Fraction(ceiling)) > 0n) return "Не хватит максимума";
        const needed = missing.numerator <= 0n ? zero : missing;
        return `${formatFraction(needed, 6, true)} из ${ceiling}`;
    });

    if (sor !== null && sochMaximum !== null) {
        addRow("Минимум целых баллов за СОЧ", ({ missing }) => {
            const needed = minimumSochPoints(missing, sochMaximum);
            return needed === null ? "Не хватит максимума" : `${needed} из ${sochMaximum.ceil()}`;
        });
    }

    return { rows, summary: "В таблице — требования после одной ФО. Введи баллы СОР и СОЧ, чтобы увидеть итог и минимум новых ФО." };
}

function updateForecast() {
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

    const currentFo = first ? zero : fo.scale(foWeight, foScale);
    const target = gradeTargets[element("forecast-grade").value];
    status.textContent = first
        ? "ФО пока нет. Прогноз рассчитан для первой оценки."
        : `Средний балл ФО — ${formatFraction(currentFo.scale(10n, foWeight))} из 10.${approximate.checked ? " Приблизительный прогноз." : ""}`;

    const { rows, summary } = forecastRows(currentFo, count, target, getAssessmentContributions());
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
    } else if (contributionField.value.trim() && !inRange(decimal(contributionField.value), sorWeight)) {
        showResult("assessment-error", "Введи вклад СОР от 0 до 25.", contributionField);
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
