
from pathlib import Path

import cv2
import numpy as np


# Model file locations
BASE_DIR = Path(__file__).resolve().parents[2]
MODEL_DIR = BASE_DIR / "models" / "facial_recognition"

DETECTION_MODEL = (
    MODEL_DIR / "face_detection_yunet_2023mar.onnx"
)

RECOGNITION_MODEL = (
    MODEL_DIR / "face_recognition_sface_2021dec.onnx"
)


class FaceRecognitionService:

    def __init__(self):
        if not DETECTION_MODEL.exists():
            raise FileNotFoundError(
                f"YuNet model not found: {DETECTION_MODEL}"
            )

        if not RECOGNITION_MODEL.exists():
            raise FileNotFoundError(
                f"SFace model not found: {RECOGNITION_MODEL}"
            )

        self.detector = cv2.FaceDetectorYN.create(
            str(DETECTION_MODEL),
            "",
            (320, 320),
            0.9,
            0.3,
            5000
        )

        self.recognizer = cv2.FaceRecognizerSF.create(
            str(RECOGNITION_MODEL),
            ""
        )

    def get_face_embedding(self, image_bytes: bytes):

        image_array = np.frombuffer(
            image_bytes,
            dtype=np.uint8
        )

        image = cv2.imdecode(
            image_array,
            cv2.IMREAD_COLOR
        )

        if image is None:
            raise ValueError("Invalid image file.")

        height, width = image.shape[:2]

        self.detector.setInputSize((width, height))

        _, faces = self.detector.detect(image)

        if faces is None or len(faces) == 0:
            return None

        if len(faces) > 1:
            raise ValueError(
                "Multiple faces detected. Please use an image with one face."
            )

        aligned_face = self.recognizer.alignCrop(
            image,
            faces[0]
        )

        feature = self.recognizer.feature(aligned_face)

        return feature.flatten().astype(float).tolist()

    def compare_faces(
        self,
        embedding1: list,
        embedding2: list
    ):

        first = np.array(
            embedding1,
            dtype=np.float32
        ).reshape(1, -1)

        second = np.array(
            embedding2,
            dtype=np.float32
        ).reshape(1, -1)

        similarity = self.recognizer.match(
            first,
            second,
            cv2.FaceRecognizerSF_FR_COSINE
        )

        return float(similarity)


# Initialize the service
face_service = FaceRecognitionService()