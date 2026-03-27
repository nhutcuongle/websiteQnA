import express from "express";
import { authenticate } from "../middlewares/authMiddleware.js";
import {
  saveQuestion,
  unsaveQuestion,
  getSavedQuestions,
  getSavedQuestionsByUserId,
} from "../controllers/savedQuestionController.js";

const router = express.Router();

router.get("/", authenticate, getSavedQuestions);
router.post("/save", authenticate, saveQuestion);
router.post("/unsave", authenticate, unsaveQuestion);
router.get("/user/:userId/saved-questions", authenticate, getSavedQuestionsByUserId);


export default router;
