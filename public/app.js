class ClaimsPortal {
    constructor() {
        this.currentStep = 1;
        this.resumeUrl = null;
        this.selectedFile = null;
        this.selectedProduct = null;
        this.selectedSupportType = null;
        this.selectedIssues = [];
        this.init();
    }

    init() {
        this.setupEventListeners();
        this.logMessage('Claims portal initialized');
    }

    setupEventListeners() {
        // Step 1: Start workflow
        document.getElementById('start-workflow-btn').addEventListener('click', () => this.startWorkflow());

        // Step 2: File upload
        const uploadArea = document.getElementById('upload-area');
        const fileInput = document.getElementById('invoice-file');
        
        uploadArea.addEventListener('click', () => fileInput.click());
        uploadArea.addEventListener('dragover', (e) => this.handleDragOver(e));
        uploadArea.addEventListener('drop', (e) => this.handleFileDrop(e));
        fileInput.addEventListener('change', (e) => this.handleFileSelect(e));
        
        document.getElementById('upload-invoice-btn').addEventListener('click', () => this.uploadInvoice());

        // Step 3: Product selection
        document.getElementById('select-products-btn').addEventListener('click', () => this.selectProducts());

        // Step 4: Issue description
        document.getElementById('describe-issues-btn').addEventListener('click', () => this.describeIssues());

        // Step 5: Complete claim
        document.getElementById('complete-claim-btn').addEventListener('click', () => this.completeClaim());
    }

    async startWorkflow() {
        const button = document.getElementById('start-workflow-btn');
        this.setButtonLoading(button, 'Starting workflow...');
        
        try {
            this.logMessage('Initiating workflow with n8n...');
            
            const response = await fetch('/api/start-workflow', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ action: 'start-claim' })
            });
            
            const data = await response.json();
            
            if (data.resumeURL) {
                this.resumeUrl = data.resumeURL;
                this.logMessage(`Workflow started successfully. Session ID: ${this.resumeUrl.split('/').pop()}`);
                this.moveToStep(2);
            } else {
                throw new Error('No resumeURL received');
            }
        } catch (error) {
            console.error('Error starting workflow:', error);
            this.logMessage('ERROR: Failed to start workflow');
            alert('Failed to start workflow. Please check the n8n connection.');
        } finally {
            this.setButtonLoading(button, '⚡ Start Claims Workflow', false);
        }
    }

    handleDragOver(e) {
        e.preventDefault();
        document.getElementById('upload-area').classList.add('dragover');
    }

    handleFileDrop(e) {
        e.preventDefault();
        document.getElementById('upload-area').classList.remove('dragover');
        const files = e.dataTransfer.files;
        if (files.length > 0) {
            this.handleFileSelect({ target: { files } });
        }
    }

    handleFileSelect(e) {
        const file = e.target.files[0];
        if (file) {
            this.selectedFile = file;
            this.logMessage(`File selected: ${file.name} (${(file.size / 1024 / 1024).toFixed(2)} MB)`);
            
            // Update upload area
            const uploadArea = document.getElementById('upload-area');
            uploadArea.innerHTML = `
                <div style="font-size: 2rem; margin-bottom: 10px;">✅</div>
                <h3>${file.name}</h3>
                <p>${(file.size / 1024 / 1024).toFixed(2)} MB</p>
            `;
            
            // Show upload button
            document.getElementById('upload-invoice-btn').classList.remove('hidden');
        }
    }

    async uploadInvoice() {
        if (!this.selectedFile || !this.resumeUrl) return;
        
        const button = document.getElementById('upload-invoice-btn');
        this.setButtonLoading(button, 'Processing invoice...');
        
        try {
            this.logMessage('Uploading invoice and analyzing with AI...');
            
            const formData = new FormData();
            formData.append('file', this.selectedFile);
            
            const response = await fetch(`/api/resume-workflow?resumeUrl=${encodeURIComponent(this.resumeUrl)}`, {
                method: 'POST',
                body: formData
            });
            
            let data = await response.json();
            
            // Handle array response from n8n workflow
            if (Array.isArray(data) && data.length > 0) {
                data = data[0]; // Extract first item from array
            }
            
            console.log('📦 Processed response:', data);
            
            if (data.products && data.resumeURL) {
                this.resumeUrl = data.resumeURL;
                this.displayProducts(data.products, data);
                this.logMessage('Invoice processed successfully. Products identified.');
                this.moveToStep(3);
            } else {
                throw new Error('Invalid response from invoice processing: ' + JSON.stringify(data));
            }
        } catch (error) {
            console.error('Error uploading invoice:', error);
            this.logMessage('ERROR: Failed to process invoice');
            alert('Failed to process invoice. Please try again.');
        } finally {
            this.setButtonLoading(button, '📤 Upload Invoice', false);
        }
    }

    displayProducts(products, invoiceData) {
        const grid = document.getElementById('product-grid');
        grid.innerHTML = '';
        
        products.forEach(product => {
            const card = document.createElement('div');
            card.className = 'product-card';
            card.innerHTML = `
                <div style="font-size: 2rem; margin-bottom: 10px;">📱</div>
                <h4>${product}</h4>
                <p style="color: #7f8c8d; margin-top: 10px;">Click to select</p>
            `;
            
            card.addEventListener('click', () => {
                document.querySelectorAll('.product-card').forEach(c => c.classList.remove('selected'));
                card.classList.add('selected');
                this.selectedProduct = product;
                document.getElementById('select-products-btn').classList.remove('hidden');
            });
            
            grid.appendChild(card);
        });

        // Update invoice preview in sidebar
        const preview = document.getElementById('invoice-preview');
        const details = document.getElementById('invoice-details');
        details.innerHTML = `
            <p><strong>Products:</strong> ${products.join(', ')}</p>
            <p><strong>Total:</strong> ${invoiceData.total_amount || 'N/A'}</p>
            <p><strong>Date:</strong> ${invoiceData.purchase_date || 'N/A'}</p>
        `;
        preview.classList.remove('hidden');
    }

    selectProducts() {
        if (!this.selectedProduct) return;
        
        // Show static support types immediately (no n8n call needed)
        this.logMessage(`Product selected: ${this.selectedProduct}`);
        
        // Show the support section
        document.getElementById('support-section').classList.remove('hidden');
        
        // Display static support options
        const staticSupportTypes = ['General Question', 'Troubleshooting', 'Warranty Claim'];
        this.displaySupportOptions(staticSupportTypes);
        this.logMessage('Support options displayed. Please select your support type.');
        
        // Hide the continue button until support type is selected
        document.getElementById('select-products-btn').classList.add('hidden');
    }

    displaySupportOptions(supportTypes) {
        const container = document.getElementById('support-options');
        container.innerHTML = '';
        
        supportTypes.forEach(type => {
            const card = document.createElement('div');
            card.className = 'support-card';
            card.innerHTML = `
                <div style="font-size: 1.5rem; margin-bottom: 10px;">
                    ${type === 'General Question' ? '❓' : type === 'Troubleshooting' ? '🔧' : '🛡️'}
                </div>
                <h4>${type}</h4>
                <p style="color: #7f8c8d; margin-top: 10px;">
                    ${type === 'General Question' ? 'Ask about features or usage' : 
                      type === 'Troubleshooting' ? 'Fix technical issues' : 
                      'Report defects or warranty claims'}
                </p>
            `;
            
            card.addEventListener('click', () => {
                document.querySelectorAll('.support-card').forEach(c => c.classList.remove('selected'));
                card.classList.add('selected');
                this.selectedSupportType = type;
                
                // Show continue button to proceed to AI-generated issues
                document.getElementById('select-products-btn').classList.remove('hidden');
                document.getElementById('select-products-btn').innerHTML = '➡️ Continue to Issues';
                document.getElementById('select-products-btn').onclick = () => this.generateIssues();
            });
            
            container.appendChild(card);
        });
    }

    async generateIssues() {
        if (!this.selectedSupportType || !this.selectedProduct || !this.resumeUrl) return;
        
        const button = document.getElementById('select-products-btn');
        this.setButtonLoading(button, 'Generating issues...');
        
        try {
            this.logMessage(`Generating issues for ${this.selectedSupportType} on ${this.selectedProduct}`);
            
            const response = await fetch(`/api/resume-workflow-json?resumeUrl=${encodeURIComponent(this.resumeUrl)}`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ 
                    selectedProduct: this.selectedProduct,
                    supportType: this.selectedSupportType
                })
            });
            
            let data = await response.json();
            
            // Handle array response from n8n workflow
            if (Array.isArray(data) && data.length > 0) {
                data = data[0]; // Extract first item from array
            }
            
            console.log('📋 Generated issues response:', data);
            
            if (data.issues && data.resumeURL) {
                this.resumeUrl = data.resumeURL;
                this.displayAIGeneratedIssues(data.issues);
                this.logMessage('AI-generated issues ready for selection.');
                this.moveToStep(4);
            } else {
                throw new Error('Invalid response from issue generation: ' + JSON.stringify(data));
            }
        } catch (error) {
            console.error('Error generating issues:', error);
            this.logMessage('ERROR: Failed to generate issues');
            alert('Failed to generate issues. Please try again.');
        } finally {
            this.setButtonLoading(button, '➡️ Continue to Issues', false);
        }
    }

    displayAIGeneratedIssues(issues) {
        const issueList = document.getElementById('issue-list');
        issueList.classList.remove('hidden');
        issueList.innerHTML = '<h3 style="margin-bottom: 15px;">Select all issues that apply:</h3>';
        
        issues.forEach(issue => {
            const item = document.createElement('div');
            item.className = 'issue-item';
            item.innerHTML = `
                <input type="checkbox" class="checkbox" value="${issue}">
                <span>${issue}</span>
            `;
            
            item.addEventListener('click', (e) => {
                if (e.target.type !== 'checkbox') {
                    const checkbox = item.querySelector('.checkbox');
                    checkbox.checked = !checkbox.checked;
                }
                
                const checkbox = item.querySelector('.checkbox');
                if (checkbox.checked) {
                    item.classList.add('selected');
                    if (!this.selectedIssues.includes(issue)) {
                        this.selectedIssues.push(issue);
                    }
                } else {
                    item.classList.remove('selected');
                    this.selectedIssues = this.selectedIssues.filter(i => i !== issue);
                }
                
                if (this.selectedIssues.length > 0) {
                    document.getElementById('describe-issues-btn').classList.remove('hidden');
                }
            });
            
            issueList.appendChild(item);
        });
    }

    displayIssueList(supportType) {
        const issueList = document.getElementById('issue-list');
        issueList.classList.remove('hidden');
        issueList.innerHTML = '<h3 style="margin-bottom: 15px;">Common Issues:</h3>';
        
        const issues = this.getIssuesForSupportType(supportType);
        
        issues.forEach(issue => {
            const item = document.createElement('div');
            item.className = 'issue-item';
            item.innerHTML = `
                <input type="checkbox" class="checkbox" value="${issue}">
                <span>${issue}</span>
            `;
            
            item.addEventListener('click', (e) => {
                if (e.target.type !== 'checkbox') {
                    const checkbox = item.querySelector('.checkbox');
                    checkbox.checked = !checkbox.checked;
                }
                
                const checkbox = item.querySelector('.checkbox');
                if (checkbox.checked) {
                    item.classList.add('selected');
                    if (!this.selectedIssues.includes(issue)) {
                        this.selectedIssues.push(issue);
                    }
                } else {
                    item.classList.remove('selected');
                    this.selectedIssues = this.selectedIssues.filter(i => i !== issue);
                }
                
                if (this.selectedIssues.length > 0) {
                    document.getElementById('describe-issues-btn').classList.remove('hidden');
                }
            });
            
            issueList.appendChild(item);
        });
    }

    getIssuesForSupportType(type) {
        const issueMap = {
            'General Question': [
                'How to use specific features',
                'Compatibility questions',
                'Setup and configuration help',
                'Performance optimization tips'
            ],
            'Troubleshooting': [
                'Device not turning on',
                'Battery not charging properly',
                'Unexpected shutdowns or restarts',
                'Overheating issues',
                'Software bugs causing shutdowns'
            ],
            'Warranty Claim': [
                'Physical damage to device',
                'Manufacturing defect',
                'Product stopped working within warranty',
                'Missing parts or accessories'
            ]
        };
        
        return issueMap[type] || [];
    }

    async describeIssues() {
        if (!this.selectedSupportType || this.selectedIssues.length === 0 || !this.resumeUrl) return;
        
        const button = document.getElementById('describe-issues-btn');
        this.setButtonLoading(button, 'Generating solutions...');
        
        try {
            this.logMessage(`Support type: ${this.selectedSupportType}, Issues: ${this.selectedIssues.join(', ')}`);
            
            const response = await fetch(`/api/resume-workflow-json?resumeUrl=${encodeURIComponent(this.resumeUrl)}`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ 
                    supportType: this.selectedSupportType,
                    selectedIssues: this.selectedIssues.join(', ')
                })
            });
            
            let data = await response.json();
            
            // Handle array response from n8n workflow
            if (Array.isArray(data) && data.length > 0) {
                data = data[0]; // Extract first item from array
            }
            
            console.log('🔧 Troubleshooting response:', data);
            
            if (data.troubleshootingSteps && data.resumeURL) {
                this.resumeUrl = data.resumeURL;
                this.displayTroubleshooting(data.troubleshootingSteps, data.contactInfo);
                this.logMessage('AI-generated troubleshooting steps ready.');
                this.moveToStep(5);
            } else {
                throw new Error('Invalid response from issue description: ' + JSON.stringify(data));
            }
        } catch (error) {
            console.error('Error describing issues:', error);
            this.logMessage('ERROR: Failed to generate troubleshooting steps');
            alert('Failed to generate troubleshooting steps. Please try again.');
        } finally {
            this.setButtonLoading(button, '➡️ Continue', false);
        }
    }

    displayTroubleshooting(steps, contactInfo) {
        const container = document.getElementById('troubleshooting-steps');
        container.innerHTML = `
            <h3 style="margin-bottom: 15px;">🔧 Troubleshooting Steps:</h3>
            <ol>
                ${steps.map(step => `<li>${step}</li>`).join('')}
            </ol>
            <div style="margin-top: 20px; padding: 15px; background: #e3f2fd; border-radius: 6px;">
                <strong>💡 Contact Information:</strong><br>
                ${contactInfo || 'For further assistance, contact support at support@example.com'}
            </div>
        `;
    }

    async completeClaim() {
        const email = document.getElementById('email-input').value;
        if (!email || !this.resumeUrl) return;
        
        const button = document.getElementById('complete-claim-btn');
        this.setButtonLoading(button, 'Sending email...');
        
        try {
            this.logMessage(`Completing claim for: ${email}`);
            
            const response = await fetch(`/api/resume-workflow-json?resumeUrl=${encodeURIComponent(this.resumeUrl)}`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ email })
            });
            
            const data = await response.json();
            
            if (data.status === 'completed') {
                this.logMessage('✅ Claim completed successfully! Email sent.');
                alert('🎉 Your claim has been processed and emailed to you!');
                
                // Update final step
                const step5 = document.getElementById('step-5');
                step5.innerHTML = `
                    <div style="text-align: center; padding: 40px;">
                        <div style="font-size: 4rem; margin-bottom: 20px;">🎉</div>
                        <h2>Claim Completed Successfully!</h2>
                        <p style="font-size: 1.2rem; margin: 20px 0;">
                            We've sent a summary of your claim and troubleshooting steps to <strong>${email}</strong>
                        </p>
                        <div style="background: #e8f5e8; padding: 20px; border-radius: 8px; margin: 20px 0;">
                            <p><strong>What's next?</strong></p>
                            <p>Check your email for detailed troubleshooting steps. If you need further assistance, please contact our support team.</p>
                        </div>
                        <button class="btn-primary" onclick="location.reload()">
                            🔄 Start New Claim
                        </button>
                    </div>
                `;
            } else {
                throw new Error('Claim completion failed');
            }
        } catch (error) {
            console.error('Error completing claim:', error);
            this.logMessage('ERROR: Failed to complete claim');
            alert('Failed to complete claim. Please try again.');
        } finally {
            this.setButtonLoading(button, '📧 Complete Claim', false);
        }
    }

    moveToStep(step) {
        // Hide all steps
        for (let i = 1; i <= 5; i++) {
            document.getElementById(`step-${i}`).classList.add('hidden');
            const stepElement = document.querySelector(`.step[data-step="${i}"]`);
            stepElement.classList.remove('active');
            if (i < step) {
                stepElement.classList.add('completed');
            }
        }
        
        // Show current step
        document.getElementById(`step-${step}`).classList.remove('hidden');
        document.querySelector(`.step[data-step="${step}"]`).classList.add('active');
        
        this.currentStep = step;
    }

    setButtonLoading(button, text, loading = true) {
        if (loading) {
            button.disabled = true;
            button.innerHTML = `
                <div class="loading">
                    <div class="spinner"></div>
                    ${text}
                </div>
            `;
        } else {
            button.disabled = false;
            button.innerHTML = text;
        }
    }

    logMessage(message) {
        const logs = document.getElementById('system-logs');
        const timestamp = new Date().toLocaleTimeString();
        logs.innerHTML += `<br>[${timestamp}] ${message}`;
        logs.scrollTop = logs.scrollHeight;
    }
}

// Initialize the application
document.addEventListener('DOMContentLoaded', () => {
    new ClaimsPortal();
});