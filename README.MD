# 🧠 String Analyzer Service

A RESTful API built for **Backend Wizards — Stage 1 Task**, designed to analyze strings, compute key properties, and provide filtered access to analyzed data.

This project is implemented using **Node.js**, **Express**, and optional in-memory storage with **Redis** for speed and persistence.

---

## 🚀 Features

For every analyzed string, the API computes and stores the following properties:

- **length** → number of characters
- **is_palindrome** → true/false if string reads the same backward
- **unique_characters** → count of distinct characters
- **word_count** → number of words separated by whitespace
- **sha256_hash** → unique hash identifier for the string
- **character_frequency_map** → object mapping each character to its frequency
- **created_at** → timestamp of creation

---

## 🧩 API Endpoints

### 1️⃣ Create / Analyze a String

**POST** `/strings`  
Request:

```json
{
  "value": "string to analyze"
}
Response (201 Created):

json
Copy code
{
  "id": "sha256_hash_value",
  "value": "string to analyze",
  "properties": {
    "length": 16,
    "is_palindrome": false,
    "unique_characters": 12,
    "word_count": 3,
    "sha256_hash": "abc123...",
    "character_frequency_map": {
      "s": 2,
      "t": 3
    }
  },
  "created_at": "2025-08-27T10:00:00Z"
}
2️⃣ Get a Specific String
GET /strings/{string_value}
Fetches analysis details for a specific string.

Response (200 OK):

json
Copy code
{
  "id": "sha256_hash_value",
  "value": "requested string",
  "properties": { /* same as above */ },
  "created_at": "2025-08-27T10:00:00Z"
}
3️⃣ Get All Strings (with Filters)
GET /strings?is_palindrome=true&min_length=5&max_length=20&word_count=2&contains_character=a

Response (200 OK):

json
Copy code
{
  "data": [ /* filtered list of analyzed strings */ ],
  "count": 15,
  "filters_applied": {
    "is_palindrome": true,
    "min_length": 5,
    "max_length": 20,
    "word_count": 2,
    "contains_character": "a"
  }
}
4️⃣ Natural Language Filtering
GET /strings/filter-by-natural-language?query=all%20single%20word%20palindromic%20strings

Response:

json
Copy code
{
  "data": [ /* filtered strings */ ],
  "count": 3,
  "interpreted_query": {
    "original": "all single word palindromic strings",
    "parsed_filters": {
      "word_count": 1,
      "is_palindrome": true
    }
  }
}
5️⃣ Delete a String
DELETE /strings/{string_value}
Deletes the analyzed string.

Response (204 No Content)

⚙️ Installation & Setup
🔸 Prerequisites
Node.js (v18+)

npm

(Optional) Redis for caching or temporary storage

🔹 Clone the Repository
bash
Copy code
git clone https://github.com/<your-username>/string-analyzer-service.git
cd string-analyzer-service
🔹 Install Dependencies
bash
Copy code
npm install
🔹 Environment Variables
Create a .env file in the project root:

env
Copy code
PORT=3000
REDIS_URL=redis://localhost:6379
🔹 Start the Server
Development mode:

bash
Copy code
npm run dev
Production mode:

bash
Copy code
npm start
Server runs at:
➡️ http://localhost:3000

🧠 Technologies Used
Tool	Purpose
Node.js	JavaScript runtime
Express.js	Web framework for building RESTful APIs
Crypto	Used for SHA-256 hashing
Redis (optional)	In-memory storage for analyzed strings
Nodemon	Development hot-reload
dotenv	Environment variable management

🧪 Testing
You can test the API using:

Postman

Thunder Client (VSCode)

curl from the terminal

Example:

bash
Copy code
curl -X POST http://localhost:3000/strings \
     -H "Content-Type: application/json" \
     -d '{"value": "madam"}'
```
