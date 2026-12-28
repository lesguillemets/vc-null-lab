import { textField } from "../core/inputs.js";

export const twoSampleFields = [
  textField("a", "Sample A", "4.2, 5.1, 6.3, 5.8, 4.9, 7.0"),
  textField("b", "Sample B", "3.2, 4.2, 4.6, 3.9, 5.5, 4.0"),
] as const;
export const threeGroupFields = [
  textField("a", "Group A", "5, 6, 7, 7, 5, 6"),
  textField("b", "Group B", "7, 8, 7, 9, 8, 8"),
  textField("c", "Group C", "5, 4, 6, 4, 5, 6"),
] as const;
