import { getAgeStylePrompt } from "./ai-listener";

describe("getAgeStylePrompt", () => {
  it("menyisipkan tone lebih santai untuk 18-24", () => {
    const prompt = getAgeStylePrompt("young_adult_18_24");
    expect(prompt).toContain("18–24 tahun");
    expect(prompt).toContain("relatable dan santai");
  });

  it("menyisipkan tone lebih hormat untuk 50+", () => {
    const prompt = getAgeStylePrompt("senior_50_plus");
    expect(prompt).toContain("50+ tahun");
    expect(prompt).toContain("sangat hormat, sabar, dan menenangkan");
  });
});
