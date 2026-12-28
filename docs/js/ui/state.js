import { defaultInputs } from "../core/inputs.js";
import { getTest } from "../tests/index.js";
export const COIN_METHODS = [
    { id: "two-prop", label: "Pooled score statistic" },
    { id: "fisher", label: "Condition on total heads" },
    { id: "coin-lrt", label: "Compare maximised likelihoods" },
];
export const isCoinTest = (id) => COIN_METHODS.some((method) => method.id === id);
/** Browser-session state, isolated from calculation and view construction. */
export class LabState {
    states = new Map();
    sharedCoins;
    constructor() {
        const example = getTest("two-prop");
        if (!example)
            throw new Error("Two-proportion test is missing from the catalogue.");
        this.sharedCoins = defaultInputs(example);
    }
    get(test) {
        let entry = this.states.get(test.id);
        if (!entry) {
            entry = { inputs: defaultInputs(test), tail: "two" };
            this.states.set(test.id, entry);
        }
        if (isCoinTest(test.id))
            Object.assign(entry.inputs, this.sharedCoins);
        return entry;
    }
    setField(test, key, value) {
        if (!test.fields.some((field) => field.key === key))
            return;
        if (isCoinTest(test.id))
            this.sharedCoins[key] = value;
        this.get(test).inputs[key] = value;
    }
    setTail(test, tail) {
        this.get(test).tail = tail;
    }
    reset(test) {
        const inputs = defaultInputs(test);
        if (isCoinTest(test.id))
            Object.assign(this.sharedCoins, inputs);
        this.states.set(test.id, { inputs, tail: "two" });
    }
}
