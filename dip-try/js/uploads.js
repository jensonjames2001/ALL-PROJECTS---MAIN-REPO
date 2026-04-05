/**
 * uploads.js — File upload handling with FileReader (mock storage via Data URLs)
 * Supports images and videos, drag-and-drop, preview grids
 */

const Uploads = (() => {

  /**
   * Initialise a drag-drop upload zone.
   * @param {string} zoneId     — id of the .upload-zone div
   * @param {string} inputId    — id of the <input type="file">
   * @param {string} previewId  — id of the preview grid container
   * @param {object} opts       — { accept, maxSizeMB, multiple, onUpdate }
   */
  function init(zoneId, inputId, previewId, opts = {}) {
    const zone    = document.getElementById(zoneId);
    const input   = document.getElementById(inputId);
    const preview = document.getElementById(previewId);
    if (!zone || !input) return;

    const {
      accept    = 'image/*',
      maxSizeMB = 10,
      multiple  = true,
      onUpdate  = null,
    } = opts;

    input.setAttribute('accept', accept);
    if (multiple) input.setAttribute('multiple', '');

    // Store file data objects against this zone
    zone._files = [];

    // --- Drag events ---
    zone.addEventListener('dragover', (e) => { e.preventDefault(); zone.classList.add('drag-over'); });
    zone.addEventListener('dragleave', ()  => zone.classList.remove('drag-over'));
    zone.addEventListener('drop', (e) => {
      e.preventDefault();
      zone.classList.remove('drag-over');
      _handleFiles(Array.from(e.dataTransfer.files), zone, preview, maxSizeMB, onUpdate);
    });

    input.addEventListener('change', (e) => {
      _handleFiles(Array.from(e.target.files), zone, preview, maxSizeMB, onUpdate);
      e.target.value = ''; // reset so the same file can be re-added
    });
  }

  function _handleFiles(files, zone, preview, maxSizeMB, onUpdate) {
    files.forEach(file => {
      if (file.size > maxSizeMB * 1024 * 1024) {
        window.showToast?.(`${file.name} exceeds ${maxSizeMB}MB limit.`, 'warning');
        return;
      }

      const reader = new FileReader();
      reader.onload = (e) => {
        const dataUrl = e.target.result;
        const fileObj = {
          id:       'f_' + Date.now() + Math.random().toString(36).slice(2),
          name:     file.name,
          type:     file.type,
          size:     file.size,
          dataUrl,
        };
        zone._files.push(fileObj);
        if (preview) _addPreviewItem(fileObj, zone, preview, onUpdate);
        onUpdate?.(zone._files);
      };
      reader.readAsDataURL(file);
    });
  }

  function _addPreviewItem(fileObj, zone, preview, onUpdate) {
    const item = document.createElement('div');
    item.className = 'upload-preview-item';
    item.dataset.fileId = fileObj.id;

    if (fileObj.type.startsWith('video/')) {
      const vid = document.createElement('video');
      vid.src = fileObj.dataUrl;
      vid.muted = true;
      vid.style.cssText = 'width:100%;height:100%;object-fit:cover;';
      item.appendChild(vid);
    } else {
      const img = document.createElement('img');
      img.src = fileObj.dataUrl;
      img.alt = fileObj.name;
      item.appendChild(img);
    }

    const removeBtn = document.createElement('button');
    removeBtn.className = 'upload-preview-remove';
    removeBtn.innerHTML = '✕';
    removeBtn.title = 'Remove';
    removeBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      zone._files = zone._files.filter(f => f.id !== fileObj.id);
      item.remove();
      onUpdate?.(zone._files);
    });

    item.appendChild(removeBtn);
    preview.appendChild(item);
  }

  /**
   * Get the current files array for a zone.
   */
  function getFiles(zoneId) {
    const zone = document.getElementById(zoneId);
    return zone?._files || [];
  }

  /**
   * Serialize files to storable format (just metadata + dataUrl).
   */
  function serialize(files) {
    return files.map(f => ({
      id: f.id, name: f.name, type: f.type, size: f.size, dataUrl: f.dataUrl,
    }));
  }

  /**
   * Render a read-only gallery from stored file objects.
   */
  function renderGallery(containerId, files) {
    const container = document.getElementById(containerId);
    if (!container) return;

    if (!files?.length) {
      container.innerHTML = '<p class="text-sm text-muted">No photos attached.</p>';
      return;
    }

    container.innerHTML = '';
    files.forEach(f => {
      const item = document.createElement('div');
      item.className = 'photo-gallery-item';

      if (f.type?.startsWith('video/')) {
        const vid = document.createElement('video');
        vid.src = f.dataUrl;
        vid.controls = true;
        vid.style.cssText = 'width:100%;height:100%;object-fit:cover;';
        item.appendChild(vid);
      } else if (f.dataUrl) {
        const img = document.createElement('img');
        img.src = f.dataUrl;
        img.alt = f.name;
        item.appendChild(img);
      } else {
        item.textContent = '📷';
      }

      // Lightbox on click
      item.addEventListener('click', () => {
        if (!f.type?.startsWith('video/') && f.dataUrl) {
          _openLightbox(f.dataUrl, f.name);
        }
      });

      container.appendChild(item);
    });
  }

  function _openLightbox(src, alt) {
    let lb = document.getElementById('_lightbox');
    if (!lb) {
      lb = document.createElement('div');
      lb.id = '_lightbox';
      lb.style.cssText = `
        position:fixed; inset:0; background:rgba(0,0,0,.9);
        z-index:9999; display:flex; align-items:center; justify-content:center;
        cursor:zoom-out; padding:1rem;
      `;
      lb.addEventListener('click', () => lb.remove());
      document.body.appendChild(lb);
    }
    lb.innerHTML = `<img src="${src}" alt="${alt || ''}" style="max-width:100%;max-height:90vh;border-radius:8px;box-shadow:0 0 80px rgba(0,0,0,.5);" />`;
    document.body.appendChild(lb);
  }

  return { init, getFiles, serialize, renderGallery };

})();
