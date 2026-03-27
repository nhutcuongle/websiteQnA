import FilteredWord from "../models/FilteredWord.js";

export const containsFilteredWord = async (text) => {
  const allWords = await FilteredWord.find({});
  const lowerText = text.toLowerCase();

  for (let w of allWords) {
    if (lowerText.includes(w.word.toLowerCase())) {
      return true;
    }
  }

  return false;
};
