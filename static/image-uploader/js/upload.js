document.addEventListener('DOMContentLoaded', function () {
    document.addEventListener('keydown', function (event) {
        if (event.key === 'Escape') {
            event.preventDefault();
            window.location.href = '/';
        }
    });
});

document.addEventListener('DOMContentLoaded', () => {
    const fileUpload = document.getElementById('file-upload');
    const imagesButton = document.getElementById('images-tab-btn');
    const uploadButton = document.getElementById('upload-tab-btn');
    const dropzone = document.querySelector('.upload__dropzone');
    const currentUploadInput = document.querySelector('.upload__input');
    const copyButton = document.querySelector('.upload__copy');
    const dropzoneTitle = dropzone?.querySelector('strong');
    const dropzoneText = dropzone?.querySelector('p');

    const allowedTypes = ['image/jpeg', 'image/png', 'image/gif'];
    const MAX_SIZE_BYTES = 5 * 1024 * 1024;

    const absoluteUrl = (relativeUrl) => `${window.location.origin}${relativeUrl}`;

    const triggerFilePicker = () => {
        if (!fileUpload) return;
        fileUpload.value = '';
        fileUpload.click();
    };

    const setDropzoneError = () => {
        if (dropzone) dropzone.classList.add('upload__dropzone--error');

        if (dropzoneTitle) {
            dropzoneTitle.textContent = 'Upload failed';
        }

        if (dropzoneText) {
            dropzoneText.innerHTML = `
                Only support .jpg, .png and gif.<br>
                Maximum file size is 5MB
            `;
        }
    };

    const resetDropzoneStatus = () => {
        if (dropzone) dropzone.classList.remove('upload__dropzone--error');

        if (dropzoneTitle) {
            dropzoneTitle.textContent = 'Select a file or drag and drop here';
        }

        if (dropzoneText) {
            dropzoneText.innerHTML = `
                Only support .jpg, .png and gif.<br>
                Maximum file size is 5MB
            `;
        }
    };

    const setCurrentUpload = (url) => {
        if (currentUploadInput) currentUploadInput.value = url;
    };

    const ensureUploadStatus = () => {
        let box = document.querySelector('.upload-status');
        if (box) return box;

        box = document.createElement('div');
        box.className = 'upload-status';
        box.innerHTML = `
            <div class="upload-status__row">
                <span class="upload-status__name">Uploading file…</span>
                <span class="upload-status__percent">0%</span>
            </div>
            <div class="upload-status__bar">
                <div class="upload-status__progress"></div>
            </div>
        `;
        const container = document.querySelector('.upload__container');
        container?.insertAdjacentElement('beforebegin', box);
        return box;
    };

    const updateUploadStatus = (fileName, percent) => {
        const box = ensureUploadStatus();
        box.classList.add('is-visible');
        box.querySelector('.upload-status__name').textContent = fileName;
        box.querySelector('.upload-status__percent').textContent = `${percent}%`;
        box.querySelector('.upload-status__progress').style.width = `${percent}%`;
    };

    const hideUploadStatus = () => {
        const box = document.querySelector('.upload-status');
        if (box) box.classList.remove('is-visible');
    };

    const showModal = ({ title, message, actions }) => {
        const overlay = document.createElement('div');
        overlay.className = 'modal-overlay';
        overlay.innerHTML = `
            <div class="modal">
                <button class="modal__close" type="button" aria-label="Close">×</button>
                <h3 class="modal__title"></h3>
                <p class="modal__message"></p>
                <div class="modal__actions"></div>
            </div>
        `;

        overlay.querySelector('.modal__title').textContent = title;
        overlay.querySelector('.modal__message').textContent = message;

        const close = () => overlay.remove();
        overlay.querySelector('.modal__close').addEventListener('click', close);

        const actionsContainer = overlay.querySelector('.modal__actions');
        actions.forEach(({ label, onClick, variant }) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.textContent = label;
            btn.className = `modal__button${variant ? ` modal__button--${variant}` : ''}`;
            btn.addEventListener('click', () => {
                close();
                if (onClick) onClick();
            });
            actionsContainer.appendChild(btn);
        });

        document.body.appendChild(overlay);
    };

    const uploadFile = (file, batchInfo = null) => new Promise((resolve) => {
        resetDropzoneStatus();

        if (!allowedTypes.includes(file.type)) {
            setDropzoneError();
            showModal({
                title: 'Error',
                message: `File "${file.name}" has a wrong format. Allowed: jpg, png, gif.`,
                actions: [
                    { label: 'OK' },
                    { label: 'Reload', onClick: triggerFilePicker, variant: 'secondary' },
                ],
            });
            resolve(null);
            return;
        }

        if (file.size > MAX_SIZE_BYTES) {
            setDropzoneError();
            showModal({
                title: 'Error',
                message: `File "${file.name}" is more than 5 mb.`,
                actions: [
                    { label: 'OK' },
                    { label: 'Reload', onClick: triggerFilePicker, variant: 'secondary' },
                ],
            });
            resolve(null);
            return;
        }

        const formData = new FormData();
        formData.append('file', file, file.name);

        const xhr = new XMLHttpRequest();
        xhr.open('POST', '/api/upload');

        const statusName = batchInfo
            ? `Uploading ${batchInfo.current} of ${batchInfo.total}: ${file.name}`
            : file.name;

        updateUploadStatus(statusName, 0);

        xhr.upload.addEventListener('progress', (event) => {
            if (!event.lengthComputable) return;
            const percent = Math.round((event.loaded / event.total) * 100);
            updateUploadStatus(statusName, percent);
        });

        xhr.addEventListener('load', () => {
            let data = null;
            try {
                data = JSON.parse(xhr.responseText);
            } catch (_) {}

            if (xhr.status >= 200 && xhr.status < 300) {
                resetDropzoneStatus();
                updateUploadStatus(statusName, 100);
                setTimeout(hideUploadStatus, 500);
                resolve(data);
                return;
            }

            setDropzoneError();
            hideUploadStatus();
            showModal({
                title: 'Error',
                message: data?.error || `Something went wrong "${file.name}".`,
                actions: [
                    { label: 'OK' },
                    { label: 'Reload', onClick: triggerFilePicker, variant: 'secondary' },
                ],
            });
            resolve(null);
        });

        xhr.addEventListener('error', () => {
            setDropzoneError();
            hideUploadStatus();
            showModal({
                title: 'Error',
                message: `Something went wrong for file "${file.name}": network error.`,
                actions: [
                    { label: 'OK' },
                    { label: 'Reload', onClick: triggerFilePicker, variant: 'secondary' },
                ],
            });
            resolve(null);
        });

        xhr.send(formData);
    });

    const handleAndUploadFiles = async (files) => {
        if (!files || files.length === 0) return;

        const filesArray = Array.from(files);

        let lastUrl = null;
        let uploadedCount = 0;
        let failedCount = 0;

        for (let i = 0; i < filesArray.length; i += 1) {
            const file = filesArray[i];

            const result = await uploadFile(file, {
                current: i + 1,
                total: filesArray.length,
            });

            if (result) {
                lastUrl = absoluteUrl(result.url);
                uploadedCount += 1;
            } else {
                failedCount += 1;
            }
        }

        if (uploadedCount > 0) {
            resetDropzoneStatus();
            setCurrentUpload(lastUrl);

            showModal({
                title: 'Success',
                message: failedCount === 0
                    ? `Uploaded: ${uploadedCount}.`
                    : `Uploaded: ${uploadedCount}. Error: ${failedCount}.`,
                actions: [{ label: 'Окей' }],
            });
        }

        if (uploadedCount === 0 && failedCount > 0) {
            setDropzoneError();
        }
    };

    if (copyButton && currentUploadInput) {
        copyButton.addEventListener('click', () => {
            const textToCopy = currentUploadInput.value;
            if (textToCopy && textToCopy !== 'https://') {
                navigator.clipboard.writeText(textToCopy).then(() => {
                    copyButton.textContent = 'COPIED!';
                    setTimeout(() => { copyButton.textContent = 'COPY'; }, 2000);
                }).catch((err) => console.error('Failed to copy text: ', err));
            }
        });
    }

    if (imagesButton) {
        imagesButton.addEventListener('click', () => {
            window.location.href = '/images';
        });
    }

    if (uploadButton) {
        uploadButton.classList.add('upload__tab--active');
    }

    if (fileUpload) {
        fileUpload.setAttribute('multiple', 'multiple');

        fileUpload.addEventListener('change', (event) => {
            resetDropzoneStatus();
            handleAndUploadFiles(event.target.files);
            event.target.value = '';
        });
    }

    if (dropzone) {
        ['dragenter', 'dragover', 'dragleave', 'drop'].forEach((eventName) => {
            dropzone.addEventListener(eventName, (e) => {
                e.preventDefault();
                e.stopPropagation();
            });
        });

        dropzone.addEventListener('drop', (event) => {
            resetDropzoneStatus();
            handleAndUploadFiles(event.dataTransfer.files);
        });
    }
});