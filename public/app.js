document.addEventListener('DOMContentLoaded', () => {
    // Get references to all the interactive elements on the page
    const uploadForm = document.getElementById('upload-form');
    const pdfFileInput = document.getElementById('pdf-file');
    const fileLabel = document.getElementById('file-label');
    const dropZone = document.getElementById('drop-zone');
    
    const resultsPlaceholder = document.getElementById('results-placeholder');
    const loadingDiv = document.getElementById('loading');
    const resultsDiv = document.getElementById('results');

    // Result fields
    const paperTitle = document.getElementById('paper-title');
    const paperAuthors = document.getElementById('paper-authors');
    const paperAbstract = document.getElementById('paper-abstract');
    const paperReferences = document.getElementById('paper-references');
    const paperKeyFindings = document.getElementById('paper-key-findings');
    const paperMethodology = document.getElementById('paper-methodology');
    const paperRelatedWork = document.getElementById('paper-related-work');
    
    // Buttons
    const copyAbstractBtn = document.getElementById('copy-abstract');
    const copyReferencesBtn = document.getElementById('copy-references');
    const downloadReportBtn = document.getElementById('download-report');

    // --- Drag and Drop Logic ---
    ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
        dropZone.addEventListener(eventName, preventDefaults, false);
    });

    function preventDefaults(e) {
        e.preventDefault();
        e.stopPropagation();
    }

    ['dragenter', 'dragover'].forEach(eventName => {
        dropZone.addEventListener(eventName, () => dropZone.classList.add('drag-over-effect'), false);
    });

    ['dragleave', 'drop'].forEach(eventName => {
        dropZone.addEventListener(eventName, () => dropZone.classList.remove('drag-over-effect'), false);
    });

    dropZone.addEventListener('drop', handleDrop, false);

    function handleDrop(e) {
        let dt = e.dataTransfer;
        let files = dt.files;
        pdfFileInput.files = files;
        updateFileLabel();
    }

    // Update file label on change
    pdfFileInput.addEventListener('change', updateFileLabel);

    function updateFileLabel() {
        if (pdfFileInput.files.length > 0) {
            fileLabel.innerHTML = `<span class="font-semibold text-gray-800">Selected:</span><p class="text-sm text-gray-600">${pdfFileInput.files[0].name}</p>`;
        } else {
            fileLabel.innerHTML = `<svg class="w-12 h-12 mx-auto mb-3 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"></path></svg><span class="font-semibold text-blue-600">Click to upload</span><p class="text-sm text-gray-500">or drag and drop a PDF</p>`;
        }
    }


    // Handle the main form submission
    uploadForm.addEventListener('submit', async (e) => {
        e.preventDefault();

        const file = pdfFileInput.files[0];
        if (!file) {
            alert('Please select a PDF file to analyze.');
            return;
        }

        const formData = new FormData();
        formData.append('pdfFile', file);

        // Update UI to show loading state
        resultsPlaceholder.classList.add('hidden');
        resultsDiv.classList.add('hidden');
        loadingDiv.classList.remove('hidden');

        try {
            const response = await fetch('/api/upload', {
                method: 'POST',
                body: formData,
            });

            if (!response.ok) {
                throw new Error(`Server error: ${response.statusText}`);
            }

            const data = await response.json();

            // Populate the HTML elements with the data
            paperTitle.textContent = data.title || 'No title found';
            paperTitle.classList.remove('hidden');
            paperAuthors.textContent = data.authors || 'Authors not found';
            paperAbstract.textContent = data.abstract || 'Abstract not found';
            paperKeyFindings.innerHTML = data.keyFindings.replace(/\* /g, '• ').replace(/\n/g, '<br>');
            paperMethodology.textContent = data.methodologyAssessment;
            
            // Populate the references list with "Find on Scholar" links
            paperReferences.innerHTML = ''; // Clear previous results
            if (Array.isArray(data.references) && data.references.length > 0 && !data.references[0].startsWith("Could not")) {
                data.references.forEach(refText => {
                    const li = document.createElement('li');
                    li.className = 'flex justify-between items-center gap-4';

                    const span = document.createElement('span');
                    span.textContent = refText.replace(/\n/g, ' ').trim();
                    li.appendChild(span);

                    const link = document.createElement('a');
                    link.href = `https://scholar.google.com/scholar?q=${encodeURIComponent(refText)}`;
                    link.target = '_blank';
                    link.className = 'flex-shrink-0 text-sm bg-blue-100 hover:bg-blue-200 text-blue-800 font-semibold py-1 px-3 rounded-md transition-colors duration-300 whitespace-nowrap';
                    link.textContent = 'Find on Scholar';
                    li.appendChild(link);

                    paperReferences.appendChild(li);
                });
            } else {
                 const li = document.createElement('li');
                 li.textContent = Array.isArray(data.references) ? data.references.join('\n') : data.references;
                 paperReferences.appendChild(li);
            }

            // Populate the related work suggestions
            paperRelatedWork.innerHTML = ''; // Clear previous results
            if (Array.isArray(data.relatedWork)) {
                data.relatedWork.forEach(suggestion => {
                    const li = document.createElement('li');
                    
                    const title = document.createElement('p');
                    title.className = 'font-semibold text-gray-800';
                    title.textContent = suggestion.title;
                    li.appendChild(title);

                    const description = document.createElement('p');
                    description.className = 'text-sm text-gray-600';
                    description.textContent = suggestion.description;
                    li.appendChild(description);

                    const link = document.createElement('a');
                    link.href = `https://scholar.google.com/scholar?q=${encodeURIComponent(suggestion.title)}`;
                    link.target = '_blank';
                    link.className = 'text-sm text-blue-600 hover:underline mt-1 inline-block';
                    link.textContent = 'Find on Google Scholar →';
                    li.appendChild(link);

                    paperRelatedWork.appendChild(li);
                });
            } else {
                const li = document.createElement('li');
                li.textContent = data.relatedWork;
                paperRelatedWork.appendChild(li);
            }
            
            resultsDiv.classList.remove('hidden');

        } catch (error) {
            console.error('Error uploading file:', error);
            alert('Failed to analyze the paper. Please check the console for details.');
            resultsPlaceholder.classList.remove('hidden');
        } finally {
            loadingDiv.classList.add('hidden');
        }
    });

    function copyToClipboard(text, button) {
        navigator.clipboard.writeText(text).then(() => {
            const originalText = button.textContent;
            button.textContent = 'Copied!';
            setTimeout(() => {
                button.textContent = originalText;
            }, 2000);
        }).catch(err => {
            console.error('Failed to copy text: ', err);
        });
    }

    copyAbstractBtn.addEventListener('click', () => {
        copyToClipboard(paperAbstract.textContent, copyAbstractBtn);
    });

    copyReferencesBtn.addEventListener('click', () => {
        const referencesText = Array.from(paperReferences.querySelectorAll('li'))
                                  .map((li, index) => `${index + 1}. ${li.querySelector('span').textContent}`)
                                  .join('\n');
        copyToClipboard(referencesText, copyReferencesBtn);
    });

    downloadReportBtn.addEventListener('click', () => {
        const title = paperTitle.textContent;
        const authors = paperAuthors.textContent;
        const keyFindings = paperKeyFindings.innerText;
        const methodology = paperMethodology.textContent;
        const abstract = paperAbstract.textContent;
        const references = Array.from(paperReferences.querySelectorAll('li'))
                               .map((li, index) => `${index + 1}. ${li.querySelector('span').textContent}`)
                               .join('\n');

        let reportContent = `AI Academic Paper Analysis Report\n`;
        reportContent += `=====================================\n\n`;
        reportContent += `Title: ${title}\n\n`;
        reportContent += `Authors: ${authors}\n\n`;
        reportContent += `-------------------------------------\n`;
        reportContent += `Key Findings (AI Summary)\n`;
        reportContent += `-------------------------------------\n${keyFindings}\n\n`;
        reportContent += `-------------------------------------\n`;
        reportContent += `Methodology Assessment (AI)\n`;
        reportContent += `-------------------------------------\n${methodology}\n\n`;
        reportContent += `-------------------------------------\n`;
        reportContent += `Abstract\n`;
        reportContent += `-------------------------------------\n${abstract}\n\n`;
        reportContent += `-------------------------------------\n`;
        reportContent += `References\n`;
        reportContent += `-------------------------------------\n${references}\n`;

        const blob = new Blob([reportContent], { type: 'text/plain;charset=utf-8' });
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        const filename = title.replace(/[^a-z0-9]/gi, '_').toLowerCase();
        link.download = `analysis_report_${filename.substring(0, 25)}.txt`;
        
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(link.href);
    });
});

