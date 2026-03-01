/**
 * Certificate Verification & Management System
 * Uses Supabase for backend. Replace SUPABASE_URL and SUPABASE_ANON_KEY with your project values.
 */

// ========== Supabase Configuration ==========
const SUPABASE_URL = 'https://uixagjykqahnaqutcfpp.supabase.co';   // e.g. https://xxxxx.supabase.co
const SUPABASE_ANON_KEY = 'sb_publishable_Zpby1nqkgJS6hA-ur5otkg_TFbO6K3n';

// Initialize Supabase client (CDN exposes createClient on window.supabase)
let supabaseClient = null;
if (window.supabase) {
  const { createClient } = window.supabase;
  supabaseClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
}

// Admin password (simple protection - change in production)
const ADMIN_PASSWORD = 'admin123';
const ADMIN_SESSION_KEY = 'cert_admin_session';

// ========== DOM Elements ==========
const tabBtns = document.querySelectorAll('.tab-btn');
const verifyTab = document.getElementById('verify-tab');
const adminTab = document.getElementById('admin-tab');
const serialInput = document.getElementById('serialInput');
const copySerialBtn = document.getElementById('copySerialBtn');
const verifyBtn = document.getElementById('verifyBtn');
const loadingSpinner = document.getElementById('loadingSpinner');
const errorAlert = document.getElementById('errorAlert');
const certificateWrapper = document.getElementById('certificateWrapper');
const certificateCard = document.getElementById('certificateCard');
const downloadCertBtn = document.getElementById('downloadCertBtn');
const totalCertificatesEl = document.getElementById('totalCertificates');
const adminLogin = document.getElementById('adminLogin');
const adminPanel = document.getElementById('adminPanel');
const adminPasswordInput = document.getElementById('adminPassword');
const adminLoginBtn = document.getElementById('adminLoginBtn');
const adminLogoutBtn = document.getElementById('adminLogoutBtn');
const certForm = document.getElementById('certForm');
const adminSuccessAlert = document.getElementById('adminSuccessAlert');
const adminErrorAlert = document.getElementById('adminErrorAlert');
const certList = document.getElementById('certList');
const searchCertificatesInput = document.getElementById('searchCertificates');

// Certificate display fields
const certFullName = document.getElementById('certFullName');
const certGradYear = document.getElementById('certGradYear');
const certFaculty = document.getElementById('certFaculty');
const certDepartment = document.getElementById('certDepartment');
const certGpa = document.getElementById('certGpa');
const certAverage = document.getElementById('certAverage');
const certSerial = document.getElementById('certSerial');
const certIssueDate = document.getElementById('certIssueDate');

// ========== Tab Navigation (SPA - no reload) ==========
function showTab(tabId) {
  document.querySelectorAll('.tab-content').forEach(el => el.classList.remove('active'));
  document.querySelectorAll('.tab-btn').forEach(btn => btn.classList.remove('active'));
  const content = document.getElementById(tabId + '-tab');
  const btn = document.querySelector(`[data-tab="${tabId}"]`);
  if (content) content.classList.add('active');
  if (btn) btn.classList.add('active');
  if (tabId === 'admin') {
    checkAdminSession();
    loadCertificatesList();
  }
  if (tabId === 'verify') {
    loadTotalCount();
  }
}

tabBtns.forEach(btn => {
  btn.addEventListener('click', () => showTab(btn.dataset.tab));
});

// ========== Load Total Certificates Count ==========
async function loadTotalCount() {
  if (!supabaseClient) return;
  try {
    const { count, error } = await supabaseClient
      .from('certificates')
      .select('id', { count: 'exact', head: true });
    if (!error && count !== null) totalCertificatesEl.textContent = count;
    else totalCertificatesEl.textContent = '—';
  } catch {
    totalCertificatesEl.textContent = '—';
  }
}

// ========== Verify Certificate ==========
function showLoading(show) {
  loadingSpinner.classList.toggle('visible', show);
  loadingSpinner.setAttribute('aria-hidden', !show);
}

function showError(show) {
  errorAlert.classList.toggle('visible', show);
  errorAlert.setAttribute('aria-hidden', !show);
}

function showCertificate(show) {
  certificateWrapper.classList.toggle('visible', show);
  certificateWrapper.setAttribute('aria-hidden', !show);
}

function fillCertificateData(data) {
  certFullName.textContent = data.full_name || '—';
  certGradYear.textContent = data.graduation_year || '—';
  certFaculty.textContent = data.faculty || '—';
  certDepartment.textContent = data.department || '—';
  certGpa.textContent = data.gpa != null ? data.gpa : '—';
  certAverage.textContent = data.average != null ? data.average : '—';
  certSerial.textContent = data.serial_number || '—';
  certIssueDate.textContent = data.issue_date ? formatDate(data.issue_date) : '—';
}

function formatDate(dateStr) {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  return isNaN(d.getTime()) ? dateStr : d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

async function verifyCertificate() {
  const serial = (serialInput.value || '').trim();
  if (!serial) return;

  showError(false);
  showCertificate(false);
  showLoading(true);

  try {
    if (!supabaseClient) {
      showLoading(false);
      showError(true);
      return;
    }
    const { data, error } = await supabaseClient
      .from('certificates')
      .select('*')
      .eq('serial_number', serial)
      .maybeSingle();

    showLoading(false);

    if (error) {
      showError(true);
      return;
    }
    if (data) {
      fillCertificateData(data);
      showCertificate(true);
    } else {
      showError(true);
    }
  } catch {
    showLoading(false);
    showError(true);
  }
}

verifyBtn.addEventListener('click', verifyCertificate);
serialInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') verifyCertificate(); });

// ========== Copy Serial Number ==========
copySerialBtn.addEventListener('click', () => {
  const serial = (serialInput.value || '').trim();
  if (!serial) return;
  navigator.clipboard.writeText(serial).then(() => {
    const label = copySerialBtn.textContent;
    copySerialBtn.textContent = 'Copied!';
    setTimeout(() => { copySerialBtn.textContent = label; }, 2000);
  });
});

// ========== Download Certificate as PDF (full content, centered on A4) ==========
downloadCertBtn.addEventListener('click', () => {
  if (!window.html2canvas || !window.jspdf) {
    alert('PDF libraries not loaded. Check your connection.');
    return;
  }
  const { jsPDF } = window.jspdf;
  // Clone so we can size it for A4 width without affecting the on-screen card
  const clone = certificateCard.cloneNode(true);
  clone.style.width = '210mm';
  clone.style.minHeight = 'auto';
  clone.style.boxSizing = 'border-box';
  const wrapper = document.createElement('div');
  wrapper.style.cssText = 'position:fixed;left:-99999px;top:0;width:210mm;z-index:-1;';
  wrapper.appendChild(clone);
  document.body.appendChild(wrapper);
  clone.offsetHeight;

  const marginMm = 12;
  const a4WidthMm = 210;
  const a4HeightMm = 297;
  const contentWidthMm = a4WidthMm - 2 * marginMm;
  const contentHeightMm = a4HeightMm - 2 * marginMm;

  html2canvas(clone, {
    scale: 2,
    useCORS: true,
    logging: false
  })
    .then((canvas) => {
      document.body.removeChild(wrapper);
      const imgW = canvas.width;
      const imgH = canvas.height;
      const ratio = imgH / imgW;
      const pdf = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });
      const pageW = pdf.internal.pageSize.getWidth();
      const pageH = pdf.internal.pageSize.getHeight();
      let drawW = contentWidthMm;
      let drawH = drawW * ratio;
      if (drawH > contentHeightMm) {
        drawH = contentHeightMm;
        drawW = drawH / ratio;
      }
      const x = (pageW - drawW) / 2;
      const y = (pageH - drawH) / 2;
      pdf.addImage(canvas.toDataURL('image/jpeg', 0.95), 'JPEG', x, y, drawW, drawH);
      pdf.save('certificate_' + (certSerial.textContent || 'cert').replace(/\s+/g, '_') + '.pdf');
    })
    .catch(() => {
      if (wrapper.parentNode) document.body.removeChild(wrapper);
    });
});

// ========== Admin Login ==========
function checkAdminSession() {
  const session = sessionStorage.getItem(ADMIN_SESSION_KEY);
  if (session === 'true') {
    adminLogin.setAttribute('aria-hidden', 'true');
    adminLogin.style.display = 'none';
    adminPanel.removeAttribute('aria-hidden');
    adminPanel.style.display = 'block';
    loadTotalCount();
    loadCertificatesList();
  } else {
    adminLogin.removeAttribute('aria-hidden');
    adminLogin.style.display = 'block';
    adminPanel.setAttribute('aria-hidden', 'true');
    adminPanel.style.display = 'none';
  }
}

const loginErrorEl = document.getElementById('loginError');
adminLoginBtn.addEventListener('click', () => {
  const pwd = (adminPasswordInput.value || '').trim();
  if (pwd === ADMIN_PASSWORD) {
    sessionStorage.setItem(ADMIN_SESSION_KEY, 'true');
    adminPasswordInput.value = '';
    if (loginErrorEl) loginErrorEl.textContent = '';
    checkAdminSession();
  } else {
    if (loginErrorEl) {
      loginErrorEl.textContent = 'Invalid password.';
      loginErrorEl.style.color = 'var(--error)';
    }
    adminErrorAlert.textContent = 'Invalid password.';
    adminErrorAlert.classList.add('visible');
    adminErrorAlert.setAttribute('aria-hidden', 'false');
    setTimeout(() => {
      adminErrorAlert.classList.remove('visible');
      if (loginErrorEl) loginErrorEl.textContent = '';
    }, 3000);
  }
});

adminLogoutBtn.addEventListener('click', () => {
  sessionStorage.removeItem(ADMIN_SESSION_KEY);
  checkAdminSession();
});

// ========== Certificate Form - Prevent Duplicate Serial ==========
async function isSerialTaken(serial) {
  if (!supabaseClient) return false;
  const { data } = await supabaseClient.from('certificates').select('id').eq('serial_number', serial).maybeSingle();
  return !!data;
}

certForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  adminSuccessAlert.classList.remove('visible');
  adminErrorAlert.classList.remove('visible');

  const serial = (document.getElementById('serialNumber').value || '').trim();
  if (!serial) return;

  const taken = await isSerialTaken(serial);
  if (taken) {
    adminErrorAlert.textContent = 'This serial number already exists. Use a unique serial number.';
    adminErrorAlert.classList.add('visible');
    adminErrorAlert.setAttribute('aria-hidden', 'false');
    return;
  }

  const issueDateInput = document.getElementById('issueDate').value;
  const payload = {
    full_name: (document.getElementById('fullName').value || '').trim(),
    serial_number: serial,
    graduation_year: (document.getElementById('graduationYear').value || '').trim(),
    faculty: (document.getElementById('faculty').value || '').trim(),
    department: (document.getElementById('department').value || '').trim(),
    gpa: parseFloat(document.getElementById('gpa').value) || 0,
    average: parseFloat(document.getElementById('average').value) || 0,
    issue_date: issueDateInput || new Date().toISOString().split('T')[0]
  };

  try {
    if (!supabaseClient) throw new Error('Supabase not configured');
    const { error } = await supabaseClient.from('certificates').insert([payload]);
    if (error) throw error;
    adminSuccessAlert.classList.add('visible');
    adminSuccessAlert.setAttribute('aria-hidden', 'false');
    certForm.reset();
    document.getElementById('issueDate').value = new Date().toISOString().split('T')[0];
    loadTotalCount();
    loadCertificatesList();
    setTimeout(() => adminSuccessAlert.classList.remove('visible'), 4000);
  } catch (err) {
    adminErrorAlert.textContent = err.message || 'Failed to save certificate.';
    adminErrorAlert.classList.add('visible');
    adminErrorAlert.setAttribute('aria-hidden', 'false');
  }
});

// Set default issue date to today
document.getElementById('issueDate').value = new Date().toISOString().split('T')[0];

// ========== Certificate List with Search & Delete ==========
let allCertificates = [];

async function loadCertificatesList() {
  if (!supabaseClient) return;
  try {
    const { data, error } = await supabaseClient.from('certificates').select('*').order('created_at', { ascending: false });
    if (error) throw error;
    allCertificates = data || [];
    renderCertList(allCertificates);
  } catch {
    certList.innerHTML = '<p class="cert-list-empty">Could not load certificates.</p>';
  }
}

function renderCertList(list) {
  if (!list.length) {
    certList.innerHTML = '<p class="cert-list-empty">No certificates yet.</p>';
    return;
  }
  certList.innerHTML = list.map(c => `
    <div class="cert-list-item" data-id="${c.id}">
      <div class="info">
        <strong>${escapeHtml(c.full_name)}</strong> · ${escapeHtml(c.serial_number)} · ${escapeHtml(c.graduation_year)}
      </div>
      <button type="button" class="btn btn-delete" data-id="${c.id}">Delete</button>
    </div>
  `).join('');
  certList.querySelectorAll('.btn-delete').forEach(btn => {
    btn.addEventListener('click', () => deleteCertificate(btn.dataset.id));
  });
}

function escapeHtml(text) {
  if (text == null) return '';
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

searchCertificatesInput.addEventListener('input', () => {
  const q = (searchCertificatesInput.value || '').trim().toLowerCase();
  if (!q) {
    renderCertList(allCertificates);
    return;
  }
  const filtered = allCertificates.filter(c =>
    (c.full_name && c.full_name.toLowerCase().includes(q)) ||
    (c.serial_number && c.serial_number.toLowerCase().includes(q))
  );
  renderCertList(filtered);
});

async function deleteCertificate(id) {
  if (!supabaseClient || !confirm('Delete this certificate?')) return;
  try {
    const { error } = await supabaseClient.from('certificates').delete().eq('id', id);
    if (error) throw error;
    loadCertificatesList();
    loadTotalCount();
  } catch (err) {
    alert(err.message || 'Could not delete.');
  }
}

// ========== Initial Load ==========
checkAdminSession();
loadTotalCount();
