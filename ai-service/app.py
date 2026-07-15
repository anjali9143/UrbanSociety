"""
Urban Community Hub — AI Classification Service
Deploy to HuggingFace Spaces or any Python hosting
"""

from flask import Flask, request, jsonify
from flask_cors import CORS
from sentence_transformers import SentenceTransformer
import numpy as np
import requests
from io import BytesIO
from PIL import Image
import torch
from torchvision import models, transforms

app = Flask(__name__)
CORS(app)

# ============================================
# TEXT CLASSIFICATION (MiniLM)
# ============================================

# Load sentence transformer for text embeddings
text_model = SentenceTransformer('all-MiniLM-L6-v2')

# Predefined complaint categories with representative descriptions
CATEGORIES = {
    'plumbing': 'water leak pipe drain bathroom toilet sink tap plumber',
    'electrical': 'electricity power wire switch socket light fan circuit breaker',
    'structural': 'wall crack ceiling floor tile door window building structure',
    'cleaning': 'garbage waste dirty hygiene pest cockroach rat cleaning sweep',
    'security': 'guard gate lock theft cctv camera security parking unauthorized',
    'elevator': 'elevator lift stuck maintenance service floor button',
    'noise': 'noise loud music construction party disturbance sound',
    'parking': 'parking car vehicle slot space unauthorized blocking',
    'garden': 'garden landscaping tree plant grass lawn maintenance',
    'general': 'complaint issue problem help request maintenance other',
}

# Pre-compute category embeddings
category_names = list(CATEGORIES.keys())
category_descriptions = list(CATEGORIES.values())
category_embeddings = text_model.encode(category_descriptions)

# Priority keywords
PRIORITY_KEYWORDS = {
    'critical': ['fire', 'flood', 'gas leak', 'emergency', 'collapse', 'danger', 'urgent', 'injury', 'electric shock'],
    'high': ['leak', 'broken', 'no water', 'no electricity', 'stuck elevator', 'security breach', 'sewage'],
    'medium': ['noise', 'dirty', 'maintenance', 'repair', 'crack', 'not working', 'pest'],
    'low': ['request', 'suggestion', 'garden', 'painting', 'cosmetic', 'minor'],
}


def classify_text(text: str) -> dict:
    """Classify complaint text into category and priority."""
    # Get text embedding
    text_embedding = text_model.encode([text.lower()])

    # Compute cosine similarities
    similarities = np.dot(text_embedding, category_embeddings.T)[0]
    similarities = similarities / (np.linalg.norm(text_embedding) * np.linalg.norm(category_embeddings, axis=1))

    # Best match
    best_idx = np.argmax(similarities)
    category = category_names[best_idx]
    confidence = float(similarities[best_idx])

    # Determine priority based on keywords
    text_lower = text.lower()
    priority = 'medium'  # default

    for p_level in ['critical', 'high', 'medium', 'low']:
        if any(kw in text_lower for kw in PRIORITY_KEYWORDS[p_level]):
            priority = p_level
            break

    return {
        'category': category,
        'priority': priority,
        'confidence': round(confidence, 3),
    }


# ============================================
# IMAGE CLASSIFICATION (MobileNetV3)
# ============================================

# Load MobileNetV3 for image classification
image_model = models.mobilenet_v3_small(pretrained=True)
image_model.eval()

# ImageNet transforms
image_transform = transforms.Compose([
    transforms.Resize(256),
    transforms.CenterCrop(224),
    transforms.ToTensor(),
    transforms.Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225]),
])

# Custom label mapping for residential complaints
RESIDENTIAL_LABELS = {
    'toilet': 'plumbing_issue',
    'bathtub': 'plumbing_issue',
    'washbasin': 'plumbing_issue',
    'switch': 'electrical_issue',
    'electric_fan': 'electrical_issue',
    'wall_crack': 'structural_issue',
    'door': 'structural_issue',
    'window': 'structural_issue',
    'garbage': 'cleaning_issue',
    'cockroach': 'pest_issue',
    'water': 'water_leak',
    'fire': 'fire_hazard',
    'smoke': 'fire_hazard',
    'car': 'parking_issue',
}

# Load ImageNet labels
try:
    imagenet_labels_url = 'https://raw.githubusercontent.com/anishathalye/imagenet-simple-labels/master/imagenet-simple-labels.json'
    imagenet_labels = requests.get(imagenet_labels_url).json()
except:
    imagenet_labels = [f'class_{i}' for i in range(1000)]


def classify_image(image_url: str) -> dict:
    """Classify complaint image using MobileNetV3."""
    try:
        response = requests.get(image_url, timeout=10)
        img = Image.open(BytesIO(response.content)).convert('RGB')
        input_tensor = image_transform(img).unsqueeze(0)

        with torch.no_grad():
            output = image_model(input_tensor)
            probabilities = torch.nn.functional.softmax(output[0], dim=0)

        top_prob, top_idx = torch.topk(probabilities, 5)
        top_label = imagenet_labels[top_idx[0].item()]

        # Map to residential context
        label = top_label.lower().replace(' ', '_')
        residential_label = RESIDENTIAL_LABELS.get(label, label)

        return {
            'label': residential_label,
            'confidence': round(top_prob[0].item(), 3),
            'raw_label': top_label,
        }
    except Exception as e:
        return {'label': 'unknown', 'confidence': 0, 'error': str(e)}


# ============================================
# API ROUTES
# ============================================

@app.route('/health', methods=['GET'])
def health():
    return jsonify({'status': 'healthy', 'models': ['MiniLM-L6-v2', 'MobileNetV3']})


@app.route('/predict/text', methods=['POST'])
def predict_text():
    data = request.get_json()
    text = data.get('text', '')

    if not text:
        return jsonify({'error': 'text field is required'}), 400

    result = classify_text(text)
    return jsonify(result)


@app.route('/predict/image', methods=['POST'])
def predict_image():
    data = request.get_json()
    image_url = data.get('image_url', '')

    if not image_url:
        return jsonify({'error': 'image_url field is required'}), 400

    result = classify_image(image_url)
    return jsonify(result)


@app.route('/predict/full', methods=['POST'])
def predict_full():
    """Combined text + image classification."""
    data = request.get_json()
    text = data.get('text', '')
    image_url = data.get('image_url', '')

    result = {}

    if text:
        result['text'] = classify_text(text)

    if image_url:
        result['image'] = classify_image(image_url)

    # Merge into final classification
    if 'text' in result:
        result['category'] = result['text']['category']
        result['priority'] = result['text']['priority']
        result['confidence'] = result['text']['confidence']
    else:
        result['category'] = 'general'
        result['priority'] = 'medium'
        result['confidence'] = 0.5

    if 'image' in result and result['image'].get('label') != 'unknown':
        result['image_label'] = result['image']['label']

    return jsonify(result)


if __name__ == '__main__':
    app.run(host='0.0.0.0', port=7860)
