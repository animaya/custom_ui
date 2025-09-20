# 🧠 Customer Claims Portal with n8n Integration

This is a complete interactive customer claims portal that integrates tightly with n8n workflows using webhooks and wait nodes. The system creates a seamless two-way communication between a custom front-end UI and an n8n workflow.

## 🚀 Quick Start

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure n8n Webhook URL
1. Go to your n8n instance
2. Open the "Customer Claims Portal" workflow (ID: `ZZdOZBYHawc6vaH1`)
3. Copy the webhook URL from the "Start Claims Workflow" node
4. Replace `YOUR_N8N_WEBHOOK_URL_HERE` in `index.js` with your actual webhook URL

### 3. Configure n8n Credentials
Set up the following credentials in your n8n instance:
- **OpenAI API**: For image analysis and AI assistance
- **Gmail**: For sending summary emails (optional but recommended)

### 4. Activate the n8n Workflow
Make sure your n8n workflow is activated (set `active: true`)

### 5. Start the Application
```bash
npm start
```

Navigate to `http://localhost:3000` to use the portal.

## 📋 How It Works

### Architecture Overview
The system follows this interaction pattern:

1. **UI** ↔ **Express Backend** ↔ **n8n Workflow**
2. Each step uses `resumeURL` to continue the workflow
3. Files are streamed directly (no intermediate storage)
4. AI processes data at each step

### Workflow Steps
1. **Initialize**: Start the claim process
2. **Upload Invoice**: AI extracts product information
3. **Select Products**: Choose affected items
4. **Describe Issues**: AI generates support categories and solutions
5. **Complete**: Send email summary with troubleshooting steps

## 🔧 Key Features

### Frontend Features
- ✅ 5-step wizard interface matching the original design
- ✅ Drag & drop file upload with preview
- ✅ Dynamic product selection from AI analysis
- ✅ Interactive support type and issue selection
- ✅ Real-time system logs
- ✅ Responsive design with modern UI

### Backend Features
- ✅ **Zero file storage** - pure streaming proxy
- ✅ File upload streaming with `duplex: 'half'`
- ✅ Separate endpoints for file vs JSON data
- ✅ Proper CORS handling
- ✅ Error handling and logging

### n8n Workflow Features
- ✅ 17-node workflow with 5 interactive sections
- ✅ OpenAI image analysis for invoice processing
- ✅ AI-generated support options and troubleshooting
- ✅ Gmail integration for email summaries
- ✅ Robust error handling with fallbacks

## 📁 Project Structure

```
custom_ui/
├── index.js              # Express backend (streaming proxy)
├── package.json          # Dependencies
├── README.md             # This file
└── public/
    ├── index.html         # Frontend UI (5-step wizard)
    └── app.js            # Frontend JavaScript logic
```

## 🔄 Data Flow

### Step 1: Initialize
- UI → Backend → n8n Webhook
- n8n responds with `resumeURL`
- UI stores `resumeURL` for next step

### Step 2: Upload Invoice
- UI → Backend (file stream) → n8n Wait Node
- n8n OpenAI analyzes image
- Returns: `{products: [], resumeURL: "..."}`

### Step 3-5: Continue Pattern
- UI → Backend (JSON) → n8n Wait Node
- n8n processes with AI
- Returns: `{data: {...}, resumeURL: "..."}`

## 🚨 Critical Implementation Details

### File Upload Streaming
```javascript
// CRITICAL: Never store files - stream directly
const response = await fetch(resumeUrl, {
    method: 'POST',
    body: req,           // Pass entire request object
    duplex: 'half',      // Required for Node.js streaming
    headers: {
        'Content-Type': req.headers['content-type'],
        'Content-Length': req.headers['content-length']
    }
});
```

### Resume URL Chain
Each n8n response includes the next `resumeURL`:
```javascript
// n8n Code node pattern
parsed.resumeURL = $execution.resumeUrl;
return [{ json: parsed }];
```

### UI State Management
```javascript
// Frontend stores resumeURL between steps
this.resumeUrl = data.resumeURL;
```

## 🛠️ Troubleshooting

### Common Issues

1. **"Failed to start workflow"**
   - Check n8n webhook URL in `index.js`
   - Ensure n8n workflow is activated
   - Verify n8n instance is accessible

2. **"Failed to process invoice"**
   - Check OpenAI credentials in n8n
   - Ensure file size is under limits
   - Verify image formats (PDF, JPG, PNG)

3. **"Failed to send email"**
   - Configure Gmail credentials in n8n
   - Check email address format
   - Verify Gmail API permissions

### Debug Mode
Check the system logs in the UI for detailed error messages and workflow progress.

## 🎯 Testing the Integration

1. **Start the backend**: `npm start`
2. **Open browser**: `http://localhost:3000`
3. **Follow the 5-step process**:
   - Click "Start Claims Workflow"
   - Upload a sample invoice/receipt
   - Select products from the AI analysis
   - Choose support type and issues
   - Enter email for summary

## 📧 Email Summary Example

The final email includes:
- Selected product and support type
- Listed issues
- AI-generated troubleshooting steps
- Contact information for further support

## 🔒 Security Notes

- Files are never stored on the server
- All data flows through n8n's secure workflow engine
- Credentials are managed within n8n's credential system
- HTTPS recommended for production deployments

---

**Built with n8n MCP Integration** | Ready for production deployment