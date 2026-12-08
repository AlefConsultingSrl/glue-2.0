export const getUnlockedSurveyIds = (uid: string): string[] => {
  try {
    const raw = localStorage.getItem(`glue_unlocked_surveys_${uid}`);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
};

export const getStandaloneSurveyPath = (_uid: string): string => "/surveys";