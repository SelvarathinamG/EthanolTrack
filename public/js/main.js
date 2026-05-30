/**
 * Main JavaScript for Landing Page
 * Handles login and registration
 */

const API_URL = 'http://localhost:5000/api';

// OTP State
let otpVerified = false;
let otpTimerInterval = null;

// Send OTP Button Handler
document.getElementById('sendOtpBtn').addEventListener('click', async () => {
    const email = document.getElementById('registerEmail').value;
    const mobile = document.getElementById('registerMobile').value;
    const aadhaar = document.getElementById('registerAadhaar').value;

    // Validate inputs
    if (!email || !mobile || !aadhaar) {
        showMessage('userMessage', 'warning', 'Please fill in Email, Aadhaar, and Mobile Number first');
        return;
    }

    if (!/^[0-9]{10}$/.test(mobile)) {
        showMessage('userMessage', 'danger', 'Please enter a valid 10-digit mobile number');
        return;
    }

    if (!/^[0-9]{12}$/.test(aadhaar)) {
        showMessage('userMessage', 'danger', 'Please enter a valid 12-digit Aadhaar number');
        return;
    }

    const sendOtpBtn = document.getElementById('sendOtpBtn');
    const originalBtnText = sendOtpBtn.innerHTML;
    sendOtpBtn.disabled = true;
    sendOtpBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Sending...';

    try {
        const response = await fetch(`${API_URL}/auth/send-otp`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, mobile, aadhaar })
        });

        const result = await response.json();

        if (result.success) {
            showMessage('userMessage', 'success', result.message);
            
            // Show OTP verification section
            document.getElementById('otpVerificationSection').style.display = 'block';
            document.getElementById('otpInput').focus();
            
            // Disable fields that shouldn't be changed after OTP is sent
            document.getElementById('registerEmail').readOnly = true;
            document.getElementById('registerMobile').readOnly = true;
            document.getElementById('registerAadhaar').readOnly = true;
            
            // Start OTP timer (5 minutes)
            startOtpTimer(300);
            
            // Change button to resend
            sendOtpBtn.innerHTML = '<i class="fas fa-redo"></i> Resend OTP';
            sendOtpBtn.disabled = false;
        } else {
            showMessage('userMessage', 'danger', result.message);
            sendOtpBtn.innerHTML = originalBtnText;
            sendOtpBtn.disabled = false;
            
            // Check if underage
            if (result.isUnderage) {
                showUnderageWarning(result.message, result.age);
            }
        }
    } catch (error) {
        console.error('Error:', error);
        showMessage('userMessage', 'danger', 'Failed to send OTP. Please try again.');
        sendOtpBtn.innerHTML = originalBtnText;
        sendOtpBtn.disabled = false;
    }
});

// Verify OTP Button Handler
document.getElementById('verifyOtpBtn').addEventListener('click', async () => {
    const email = document.getElementById('registerEmail').value;
    const mobile = document.getElementById('registerMobile').value;
    const otp = document.getElementById('otpInput').value;

    if (!otp || otp.length !== 6) {
        showMessage('userMessage', 'warning', 'Please enter the 6-digit OTP');
        return;
    }

    const verifyOtpBtn = document.getElementById('verifyOtpBtn');
    const originalBtnText = verifyOtpBtn.innerHTML;
    verifyOtpBtn.disabled = true;
    verifyOtpBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Verifying...';

    try {
        const response = await fetch(`${API_URL}/auth/verify-otp`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, mobile, otp })
        });

        const result = await response.json();

        if (result.success) {
            otpVerified = true;
            showMessage('userMessage', 'success', result.message);
            
            // Show verified message
            document.getElementById('otpVerifiedMsg').classList.remove('d-none');
            document.getElementById('otpTimer').classList.add('d-none');
            
            // Disable OTP input and verify button
            document.getElementById('otpInput').readOnly = true;
            verifyOtpBtn.disabled = true;
            verifyOtpBtn.innerHTML = '<i class="fas fa-check"></i> Verified';
            verifyOtpBtn.classList.remove('btn-success');
            verifyOtpBtn.classList.add('btn-secondary');
            
            // Enable register button
            document.getElementById('registerSubmitBtn').disabled = false;
            
            // Clear timer
            if (otpTimerInterval) {
                clearInterval(otpTimerInterval);
            }
        } else {
            showMessage('userMessage', 'danger', result.message);
            verifyOtpBtn.innerHTML = originalBtnText;
            verifyOtpBtn.disabled = false;
        }
    } catch (error) {
        console.error('Error:', error);
        showMessage('userMessage', 'danger', 'Verification failed. Please try again.');
        verifyOtpBtn.innerHTML = originalBtnText;
        verifyOtpBtn.disabled = false;
    }
});

// OTP Timer Function
function startOtpTimer(seconds) {
    const timerElement = document.getElementById('otpTimer');
    let remainingTime = seconds;
    
    const updateTimer = () => {
        const minutes = Math.floor(remainingTime / 60);
        const secs = remainingTime % 60;
        timerElement.textContent = `OTP expires in ${minutes}:${secs.toString().padStart(2, '0')}`;
        
        if (remainingTime <= 0) {
            clearInterval(otpTimerInterval);
            timerElement.textContent = 'OTP expired. Please request a new one.';
            timerElement.classList.add('text-danger');
        } else {
            timerElement.classList.remove('text-danger');
        }
        
        remainingTime--;
    };
    
    updateTimer();
    otpTimerInterval = setInterval(updateTimer, 1000);
}

// User Login
document.getElementById('userLoginForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const formData = new FormData(e.target);
    const data = {
        email: formData.get('email'),
        password: formData.get('password')
    };

    try {
        const response = await fetch(`${API_URL}/auth/user/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        });

        const result = await response.json();

        if (result.success) {
            localStorage.setItem('token', result.token);
            localStorage.setItem('userRole', 'user');
            localStorage.setItem('userName', result.user.name);
            showMessage('userMessage', 'success', 'Login successful! Redirecting...');
            setTimeout(() => {
                window.location.href = '/user-dashboard';
            }, 1000);
        } else {
            showMessage('userMessage', 'danger', result.message || 'Login failed');
        }
    } catch (error) {
        console.error('Error:', error);
        showMessage('userMessage', 'danger', 'Connection error. Please try again.');
    }
});

// User Registration
document.getElementById('userRegisterForm').addEventListener('submit', async (e) => {
    e.preventDefault();

    // Check if OTP is verified
    if (!otpVerified) {
        showMessage('userMessage', 'warning', 'Please verify your mobile number with OTP first');
        return;
    }

    const formData = new FormData(e.target);
    const data = {
        name: formData.get('name'),
        email: formData.get('email'),
        mobile: formData.get('mobile'),
        password: formData.get('password'),
        aadhaar: formData.get('aadhaar')
    };

    // Disable submit button
    const submitBtn = document.getElementById('registerSubmitBtn');
    const originalBtnText = submitBtn.innerHTML;
    submitBtn.disabled = true;
    submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Registering...';

    try {
        const response = await fetch(`${API_URL}/auth/user/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        });

        const result = await response.json();

        if (result.success) {
            localStorage.setItem('token', result.token);
            localStorage.setItem('userRole', 'user');
            localStorage.setItem('userName', result.user.name);
            showMessage('userMessage', 'success', 'Registration successful! Redirecting...');
            setTimeout(() => {
                window.location.href = '/user-dashboard';
            }, 1000);
        } else {
            // Check if user is underage
            if (result.isUnderage) {
                showUnderageWarning(result.message, result.age);
            } else {
                showMessage('userMessage', 'danger', result.message || 'Registration failed');
            }
            submitBtn.innerHTML = originalBtnText;
            submitBtn.disabled = false;
        }
    } catch (error) {
        console.error('Error:', error);
        showMessage('userMessage', 'danger', 'Connection error. Please try again.');
        submitBtn.innerHTML = originalBtnText;
        submitBtn.disabled = false;
    }
});

// Vendor Login
document.getElementById('vendorLoginForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const formData = new FormData(e.target);
    const data = {
        email: formData.get('email'),
        password: formData.get('password')
    };

    try {
        const response = await fetch(`${API_URL}/auth/vendor/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        });

        const result = await response.json();

        if (result.success) {
            localStorage.setItem('token', result.token);
            localStorage.setItem('userRole', 'vendor');
            localStorage.setItem('shopName', result.user.shopName);
            showMessage('vendorMessage', 'success', 'Login successful! Redirecting...');
            setTimeout(() => {
                window.location.href = '/vendor-dashboard';
            }, 1000);
        } else {
            showMessage('vendorMessage', 'danger', result.message || 'Login failed');
        }
    } catch (error) {
        console.error('Error:', error);
        showMessage('vendorMessage', 'danger', 'Connection error. Please try again.');
    }
});

// Vendor Registration
document.getElementById('vendorRegisterForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const formData = new FormData(e.target);
    const data = {
        name: formData.get('name'),
        email: formData.get('email'),
        password: formData.get('password'),
        shopName: formData.get('shopName'),
        licenseNumber: formData.get('licenseNumber'),
        address: formData.get('address'),
        phone: formData.get('phone')
    };

    try {
        const response = await fetch(`${API_URL}/auth/vendor/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        });

        const result = await response.json();

        if (result.success) {
            localStorage.setItem('token', result.token);
            localStorage.setItem('userRole', 'vendor');
            localStorage.setItem('shopName', result.user.shopName);
            showMessage('vendorRegMessage', 'success', 'Registration successful! Redirecting...');
            setTimeout(() => {
                window.location.href = '/vendor-dashboard';
            }, 1000);
        } else {
            showMessage('vendorRegMessage', 'danger', result.message || 'Registration failed');
        }
    } catch (error) {
        console.error('Error:', error);
        showMessage('vendorRegMessage', 'danger', 'Connection error. Please try again.');
    }
});

// Admin Login
document.getElementById('adminLoginForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const formData = new FormData(e.target);
    const data = {
        email: formData.get('email'),
        password: formData.get('password')
    };

    try {
        const response = await fetch(`${API_URL}/auth/admin/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        });

        const result = await response.json();

        if (result.success) {
            localStorage.setItem('token', result.token);
            localStorage.setItem('userRole', 'admin');
            localStorage.setItem('adminName', result.user.name);
            showMessage('adminMessage', 'success', 'Login successful! Redirecting...');
            setTimeout(() => {
                window.location.href = '/admin-dashboard';
            }, 1000);
        } else {
            showMessage('adminMessage', 'danger', result.message || 'Login failed');
        }
    } catch (error) {
        console.error('Error:', error);
        showMessage('adminMessage', 'danger', 'Connection error. Please try again.');
    }
});

// Helper function to show messages
function showMessage(elementId, type, message) {
    const messageDiv = document.getElementById(elementId);
    messageDiv.innerHTML = `
        <div class="alert alert-${type} alert-dismissible fade show" role="alert">
            ${message}
            <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
        </div>
    `;
}

// Helper function to show underage warning modal
function showUnderageWarning(message, age) {
    // Create modal HTML if it doesn't exist
    let modal = document.getElementById('underageWarningModal');
    if (!modal) {
        const modalHTML = `
            <div class="modal fade" id="underageWarningModal" tabindex="-1" data-bs-backdrop="static">
                <div class="modal-dialog modal-dialog-centered">
                    <div class="modal-content border-danger">
                        <div class="modal-header bg-danger text-white">
                            <h5 class="modal-title">
                                <i class="fas fa-exclamation-triangle"></i> Age Restriction Warning
                            </h5>
                        </div>
                        <div class="modal-body text-center py-4">
                            <i class="fas fa-ban fa-4x text-danger mb-3"></i>
                            <h4 class="mb-3" id="underageMessage">Registration Not Allowed</h4>
                            <p class="lead mb-2" id="underageDetails"></p>
                            <p class="text-muted">You must be at least 18 years old to register for AlcoSecure.</p>
                            <div class="alert alert-warning mt-3">
                                <strong>Legal Drinking Age:</strong> Only individuals of legal drinking age are permitted to use this system.
                            </div>
                        </div>
                        <div class="modal-footer">
                            <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Close</button>
                        </div>
                    </div>
                </div>
            </div>
        `;
        document.body.insertAdjacentHTML('beforeend', modalHTML);
        modal = document.getElementById('underageWarningModal');
    }
    
    // Update modal content
    document.getElementById('underageMessage').textContent = message;
    document.getElementById('underageDetails').textContent = age ? `Your current age: ${age} years` : '';
    
    // Show modal
    const bsModal = new bootstrap.Modal(modal);
    bsModal.show();
}
