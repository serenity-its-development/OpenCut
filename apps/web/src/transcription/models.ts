import type {
	TranscriptionModel,
	TranscriptionModelId,
} from "./types";

const ALL_MODELS: TranscriptionModel[] = [
	{
		id: "whisper-tiny",
		name: "Tiny",
		huggingFaceId: "onnx-community/whisper-tiny",
		description: "Fastest, lower accuracy",
	},
	{
		id: "whisper-small",
		name: "Small",
		huggingFaceId: "onnx-community/whisper-small",
		description: "Good balance of speed and accuracy",
	},
	{
		id: "whisper-medium",
		name: "Medium",
		huggingFaceId: "onnx-community/whisper-medium",
		description: "Higher accuracy, slower",
	},
	{
		id: "whisper-large-v3-turbo",
		name: "Large v3 Turbo",
		huggingFaceId: "onnx-community/whisper-large-v3-turbo",
		description: "Best accuracy, requires WebGPU for good performance",
	},
];

// In the OneOS Craft window only the model built beside Cut is offered (oneos-frame/build.mjs): nothing is fetched from anywhere else.
const SHIPPED = process.env.CUT_SHIPPED_MODEL as TranscriptionModelId | undefined;

export const TRANSCRIPTION_MODELS: TranscriptionModel[] = SHIPPED
	? ALL_MODELS.filter((m) => m.id === SHIPPED)
	: ALL_MODELS;

export const DEFAULT_TRANSCRIPTION_MODEL: TranscriptionModelId =
	SHIPPED ?? "whisper-small";
