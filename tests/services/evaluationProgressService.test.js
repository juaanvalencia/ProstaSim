import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../src/services/supabase", async () => {
  const { createFakeSupabase } = await import("../helpers/fakeSupabase");
  return { supabase: createFakeSupabase() };
});

import { supabase } from "../../src/services/supabase";
import { getEvaluationAttempts, saveEvaluationAttempt } from "../../src/services/evaluationProgressService";

beforeEach(() => vi.clearAllMocks());

describe("evaluationProgressService", () => {
  it("saves the student's result with the grade as a number", async () => {
    await saveEvaluationAttempt({ userId: "user-1", correctAnswers: 8, totalQuestions: 10, grade: "4.0" });

    expect(supabase.from).toHaveBeenCalledWith("evaluation_attempts");
    expect(supabase.query.insert).toHaveBeenCalledWith({
      user_id: "user-1",
      correct_answers: 8,
      total_questions: 10,
      grade: 4,
    });
  });

  it("returns the error when the result cannot be saved", async () => {
    supabase.query.insert.mockResolvedValueOnce({ data: null, error: { message: "new row violates row-level security policy" } });

    const { error } = await saveEvaluationAttempt({ userId: "user-1", correctAnswers: 0, totalQuestions: 10, grade: 0 });

    expect(error.message).toBe("new row violates row-level security policy");
  });

  it("reads only the student's results, newest first", async () => {
    const rows = [{ id: "e1", correct_answers: 8, total_questions: 10, grade: 4, completed_at: "2026-11-29T10:00:00Z" }];
    supabase.query.order.mockResolvedValueOnce({ data: rows, error: null });

    const { data } = await getEvaluationAttempts("user-1");

    expect(supabase.from).toHaveBeenCalledWith("evaluation_attempts");
    expect(supabase.query.select).toHaveBeenCalledWith("id, correct_answers, total_questions, grade, completed_at");
    expect(supabase.query.eq).toHaveBeenCalledWith("user_id", "user-1");
    expect(supabase.query.order).toHaveBeenCalledWith("completed_at", { ascending: false });
    expect(data).toEqual(rows);
  });
});
