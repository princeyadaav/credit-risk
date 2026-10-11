
const loanForm = document.getElementById("loanForm");
const submitBtn = document.getElementById("submitBtn");
const errorMessage = document.getElementById("errorMessage");
const resultSection = document.getElementById("resultSection");

const numericFields = [
    "person_age",
    "person_income",
    "person_emp_length",
    "loan_amnt",
    "loan_int_rate",
    "loan_percent_income",
    "cb_person_cred_hist_length"
];

function getLoanData() {
    const data = {};

    const fields = [
        "person_age",
        "person_income",
        "person_home_ownership",
        "person_emp_length",
        "loan_intent",
        "loan_grade",
        "loan_amnt",
        "loan_int_rate",
        "loan_percent_income",
        "cb_person_default_on_file",
        "cb_person_cred_hist_length"
    ];

    fields.forEach((field) => {
        const element = document.getElementById(field);

        data[field] = numericFields.includes(field)
            ? Number(element.value)
            : element.value;
    });

    return data;
}

function showError(message) {
    errorMessage.textContent = message;
    errorMessage.hidden = false;
}

function hideError() {
    errorMessage.textContent = "";
    errorMessage.hidden = true;
}

function displayResults(result) {
    const probability = Number(result.default_probability);
    const threshold = Number(result.threshold);

    if (
        !Number.isFinite(probability) ||
        !Number.isFinite(threshold) ||
        probability < 0 ||
        probability > 1 ||
        threshold < 0 ||
        threshold > 1 ||
        ![0, 1].includes(result.default_prediction)
    ) {
        throw new Error("The API returned an invalid prediction response.");
    }

    const isHighRisk = result.default_prediction === 1;

    document.getElementById("probabilityValue").textContent =
        `${(probability * 100).toFixed(2)}%`;

    document.getElementById("thresholdValue").textContent =
        `${(threshold * 100).toFixed(2)}%`;

    document.getElementById("predictionValue").textContent =
        isHighRisk ? "High Risk" : "Low Risk";

    const riskBadge = document.getElementById("riskBadge");

    riskBadge.textContent = isHighRisk
        ? "● High Risk"
        : "● Low Risk";

    riskBadge.className = `risk-badge ${isHighRisk ? "high" : "low"}`;

    const probabilityBar = document.getElementById("probabilityBar");

    probabilityBar.style.width = `${probability * 100}%`;
    probabilityBar.style.background = isHighRisk ? "#d64545" : "#24b47e";

    document.getElementById("resultExplanation").textContent =
        isHighRisk
            ? `The model estimates a ${(probability * 100).toFixed(2)}% probability of default. This meets or exceeds the configured ${(threshold * 100).toFixed(2)}% decision threshold. Review the application carefully.`
            : `The model estimates a ${(probability * 100).toFixed(2)}% probability of default, below the configured ${(threshold * 100).toFixed(2)}% decision threshold. This is a model classification, not a guarantee of repayment.`;

    resultSection.hidden = false;
    resultSection.scrollIntoView({
        behavior: "smooth",
        block: "start"
    });
}

loanForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    hideError();

    if (!loanForm.reportValidity()) {
        return;
    }

    const data = getLoanData();

    if (data.person_age < 18 || data.person_age > 100) {
        showError("Applicant age must be between 18 and 100.");
        return;
    }

    if (data.person_emp_length < 0 || data.person_emp_length > 100) {
        showError("Employment length must be between 0 and 100 years.");
        return;
    }

    if (
        data.cb_person_cred_hist_length < 0 ||
        data.cb_person_cred_hist_length > 100
    ) {
        showError("Credit history length must be between 0 and 100 years.");
        return;
    }

    if (data.loan_percent_income < 0 || data.loan_percent_income > 1) {
        showError("Loan-to-income ratio must be between 0 and 1.");
        return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = "Analyzing...";
    resultSection.hidden = true;

    try {
        const response = await fetch("/predict", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(data)
        });

        if (!response.ok) {
            const errorData = await response.json().catch(() => null);

            const detail = errorData?.detail;

            throw new Error(
                typeof detail === "string"
                    ? detail
                    : `Prediction request failed (${response.status}).`
            );
        }

        const result = await response.json();
        displayResults(result);

    } catch (error) {
        console.error("Prediction error:", error);

        showError(
            error.message === "Failed to fetch"
                ? "Unable to connect to the API. Make sure FastAPI is running and the model files loaded correctly."
                : error.message || "Something went wrong. Please try again."
        );

    } finally {
        submitBtn.disabled = false;
        submitBtn.innerHTML = 'Analyze Credit Risk <span>→</span>';
    }
});

loanForm.addEventListener("reset", () => {
    hideError();
    resultSection.hidden = true;
});
