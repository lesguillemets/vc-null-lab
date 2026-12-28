export function numberField(key, label, value, min, max, step = 1, help = "") {
    return { key, label, value, min, max, step, help, type: "number" };
}
export function textField(key, label, value, help = "") {
    return { key, label, value, help, type: "textarea" };
}
/** The only type assertion at the schema boundary. Every field is runtime-validated first. */
function parseInputs(fields, raw) {
    const parsed = {};
    for (const field of fields) {
        const text = raw[field.key];
        if (typeof text !== "string") {
            throw new Error(`${field.label}: input is missing.`);
        }
        if (field.type === "textarea") {
            parsed[field.key] = text;
            continue;
        }
        if (text.trim() === "") {
            throw new Error(`${field.label}: enter a number.`);
        }
        const value = Number(text);
        if (!Number.isFinite(value) ||
            value < field.min ||
            value > field.max ||
            (field.step === 1 && !Number.isInteger(value))) {
            throw new Error(field.label +
                ": enter " +
                (field.step === 1 ? "an integer" : "a number") +
                " from " +
                field.min +
                " to " +
                field.max +
                ".");
        }
        parsed[field.key] = value;
    }
    return parsed;
}
export function defineTest(spec) {
    const { compute, ...metadata } = spec;
    return {
        ...metadata,
        calculate(raw, tail) {
            const result = compute(parseInputs(spec.fields, raw), spec.tails ? tail : "greater");
            if (!Number.isFinite(result.statistic) ||
                !Number.isFinite(result.pValue) ||
                result.pValue < 0 ||
                result.pValue > 1 + 1e-8) {
                throw new Error("The statistic or probability is numerically undefined for these data.");
            }
            return result;
        },
    };
}
export function defaultInputs(test) {
    return Object.fromEntries(test.fields.map((field) => [field.key, String(field.value)]));
}
