import { supabase } from "./supabase";

const TABLE = "evaluation_attempts";

export async function saveEvaluationAttempt({ userId, correctAnswers, totalQuestions, grade }) {
  return await supabase.from(TABLE).insert({
    user_id: userId,
    correct_answers: correctAnswers,
    total_questions: totalQuestions,
    grade: Number(grade),
  });
}

export async function getEvaluationAttempts(userId) {
  return await supabase
    .from(TABLE)
    .select("id, correct_answers, total_questions, grade, completed_at")
    .eq("user_id", userId)
    .order("completed_at", { ascending: false });
}
