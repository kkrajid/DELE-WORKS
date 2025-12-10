import { useState, useEffect } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api } from "../services/api";
import { toast } from "react-toastify";
import logo from "../assets/nexus_logo.svg";
import loginBackgroundVideo from "../assets/Abstract_Waves_Video_Generation.mp4";
import { Lock, ArrowRight, Loader2, Shield, Sparkles, CheckCircle2, Key } from "lucide-react";

const PasswordResetConfirm = () => {
  const [passwords, setPasswords] = useState({
    password: "",  // Changed from new_password to match backend
    password2: "", // Changed from confirm_password to match backend
  });
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [isSuccess, setIsSuccess] = useState(false);
  const [isVideoLoaded, setIsVideoLoaded] = useState(false);
  const navigate = useNavigate();
  const { uidb64, token } = useParams();

  useEffect(() => {
    if (!token || !uidb64) {
      setError("Invalid password reset link. Please request a new one.");
      return;
    }
    
    // Validate token on component mount
    const validateToken = async () => {
      try {
        await api.get(`/auth/password-reset-confirm/${uidb64}/${token}/`);
      } catch (err) {
        const errorData = err.response?.data;
        if (errorData?.code === 'invalid_token' || errorData?.code === 'invalid_uid') {
          setError(errorData.error || "Invalid or expired password reset link. Please request a new one.");
        }
      }
    };
    
    validateToken();
  }, [token, uidb64]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setPasswords((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (passwords.password !== passwords.password2) {
      setError("Passwords do not match");
      return;
    }

    if (passwords.password.length < 8) {
      setError("Password must be at least 8 characters long");
      return;
    }

    setIsLoading(true);
    setError("");

    try {
      const response = await api.post("/auth/password-reset-confirm/", {
        token,
        uidb64,
        password: passwords.password,
        password2: passwords.password2,
      });

      setIsSuccess(true);
      toast.success(response.data?.message || "Password has been reset successfully");

      setTimeout(() => {
        navigate("/login");
      }, 3000);
    } catch (err) {
      const errorData = err.response?.data;
      let errorMessage = "Failed to reset password. The link may have expired.";
      
      if (errorData) {
        if (errorData.error) {
          errorMessage = errorData.error;
        } else if (errorData.password) {
          errorMessage = Array.isArray(errorData.password) ? errorData.password[0] : errorData.password;
        } else if (errorData.detail) {
          errorMessage = errorData.detail;
        } else if (errorData.message) {
          errorMessage = errorData.message;
        }
      }
      
      setError(errorMessage);
      toast.error(errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  // Password strength indicator
  const getPasswordStrength = () => {
    const password = passwords.password;
    if (!password) return { strength: 0, label: "", color: "" };
    
    let strength = 0;
    if (password.length >= 8) strength++;
    if (password.length >= 12) strength++;
    if (/[a-z]/.test(password) && /[A-Z]/.test(password)) strength++;
    if (/\d/.test(password)) strength++;
    if (/[^a-zA-Z\d]/.test(password)) strength++;

    if (strength <= 2) return { strength: 33, label: "Weak", color: "#DC2626" };
    if (strength <= 3) return { strength: 66, label: "Medium", color: "#fb923c" };
    return { strength: 100, label: "Strong", color: "#10b981" };
  };

  const passwordStrength = getPasswordStrength();

  return (
    <div 
      className="min-h-screen flex items-center justify-center p-4 relative overflow-hidden"
      style={{ 
        background: 'linear-gradient(135deg, #f59e0b 0%, #E42527 100%)',
      }}
    >
      {/* Animated Video Background */}
      <video
        autoPlay
        loop
        muted
        playsInline
        onLoadedData={() => setIsVideoLoaded(true)}
        className="absolute inset-0 w-full h-full object-cover z-0 transition-opacity duration-1000"
        style={{ 
          opacity: isVideoLoaded ? 1 : 0,
          filter: 'brightness(0.7) saturate(1.2)'
        }}
      >
        <source src={loginBackgroundVideo} type="video/mp4" />
      </video>
      
      {/* Multi-layered Gradient Overlays */}
      <div 
        className="absolute inset-0 z-[1]"
        style={{
          background: 'linear-gradient(135deg, rgba(245, 158, 11, 0.8) 0%, rgba(228, 37, 39, 0.8) 100%)',
          animation: 'gradientShift 15s ease infinite',
        }}
      />
      
      <div 
        className="absolute inset-0 z-[2]"
        style={{
          background: 'radial-gradient(circle at 20% 50%, rgba(228, 37, 39, 0.15) 0%, transparent 50%)',
        }}
      />
      
      <div 
        className="absolute inset-0 z-[3]"
        style={{
          background: 'radial-gradient(circle at 80% 20%, rgba(251, 146, 60, 0.15) 0%, transparent 50%)',
        }}
      />

      {/* Floating Particles Effect */}
      <div className="absolute inset-0 z-[4] overflow-hidden pointer-events-none">
        {[...Array(20)].map((_, i) => (
          <div
            key={i}
            className="absolute rounded-full bg-white/10"
            style={{
              width: Math.random() * 6 + 2 + 'px',
              height: Math.random() * 6 + 2 + 'px',
              left: Math.random() * 100 + '%',
              top: Math.random() * 100 + '%',
              animation: `float ${Math.random() * 10 + 10}s ease-in-out infinite`,
              animationDelay: `${Math.random() * 5}s`,
            }}
          />
        ))}
      </div>
      
      {/* Glassmorphism Card */}
      <div 
        className="w-full max-w-[480px] relative z-10 transition-all duration-500 hover:scale-[1.02]"
        style={{
          animation: 'slideUp 0.6s ease-out',
        }}
      >
        <div
          className="backdrop-blur-2xl rounded-2xl border shadow-2xl overflow-hidden"
          style={{ 
            background: 'rgba(255, 255, 255, 0.95)',
            borderColor: 'rgba(255, 255, 255, 0.3)',
            boxShadow: '0 8px 32px 0 rgba(31, 38, 135, 0.37), 0 0 0 1px rgba(255, 255, 255, 0.1) inset',
          }}
        >
          {/* Animated Header Gradient */}
          <div 
            className="h-1.5 w-full"
            style={{
              background: 'linear-gradient(90deg, #E42527 0%, #fb923c 50%, #f59e0b 100%)',
              backgroundSize: '200% 100%',
              animation: 'gradientSlide 3s ease infinite',
            }}
          />

          {/* Header - Premium Style */}
          <div className="px-8 py-6 text-center relative">
            {/* Sparkle Icon */}
            <div className="absolute top-4 right-6">
              <Sparkles 
                className="w-5 h-5 animate-pulse" 
                style={{ 
                  color: '#E42527',
                  filter: 'drop-shadow(0 0 8px rgba(228, 37, 39, 0.3))'
                }} 
              />
            </div>

            <div className="flex items-center justify-center gap-3 mb-3">
              <div 
                className="relative"
                style={{ 
                  width: '48px', 
                  height: '48px',
                  animation: 'logoFloat 3s ease-in-out infinite'
                }}
              >
                <div 
                  className="absolute inset-0 rounded-xl blur-md"
                  style={{ 
                    background: 'linear-gradient(135deg, #E42527 0%, #fb923c 100%)',
                    opacity: 0.4,
                  }}
                />
                <div 
                  className="relative w-full h-full rounded-xl p-2 flex items-center justify-center"
                  style={{ 
                    background: 'linear-gradient(135deg, #E42527 0%, #C71E23 100%)',
                  }}
                >
                  <img src={logo} alt="Nexus Logo" className="w-full h-full" />
                </div>
              </div>
            </div>
            
            <h1 
              className="text-3xl font-bold mb-2"
              style={{ 
                background: 'linear-gradient(135deg, #1A1A1A 0%, #4B5563 100%)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
                letterSpacing: '-0.03em'
              }}
            >
              {isSuccess ? "Success!" : "Set New Password"}
            </h1>
            
            <p className="text-sm font-medium" style={{ color: '#6B7280' }}>
              {isSuccess 
                ? "Your password has been reset" 
                : "Enter your new password below"}
            </p>
          </div>

          <div className="px-8 pb-8">
            {isSuccess ? (
              <div className="space-y-6" style={{ animation: 'fadeIn 0.5s ease-out' }}>
                {/* Success Icon */}
                <div className="flex justify-center">
                  <div 
                    className="relative"
                    style={{
                      animation: 'scaleIn 0.5s ease-out'
                    }}
                  >
                    <div 
                      className="absolute inset-0 rounded-full blur-xl"
                      style={{ 
                        background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                        opacity: 0.3,
                      }}
                    />
                    <div 
                      className="relative w-20 h-20 rounded-full flex items-center justify-center"
                      style={{ 
                        background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                      }}
                    >
                      <CheckCircle2 className="w-10 h-10 text-white" />
                    </div>
                  </div>
                </div>

                {/* Success Message */}
                <div 
                  className="text-center space-y-3 px-4 py-5 rounded-xl"
                  style={{
                    background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.1) 0%, rgba(5, 150, 105, 0.1) 100%)',
                    border: '1px solid rgba(16, 185, 129, 0.2)'
                  }}
                >
                  <p className="text-sm font-semibold" style={{ color: '#059669' }}>
                    Password reset successful!
                  </p>
                  <p className="text-sm" style={{ color: '#6B7280' }}>
                    Your password has been updated successfully
                  </p>
                  <p className="text-xs" style={{ color: '#9CA3AF' }}>
                    Redirecting to login page...
                  </p>
                </div>

                {/* Loading Animation */}
                <div className="flex justify-center">
                  <Loader2 className="w-8 h-8 animate-spin" style={{ color: '#E42527' }} />
                </div>
              </div>
            ) : (
              <>
                {/* Error Message */}
                {error && (
                  <div 
                    className="mb-5 px-4 py-3 rounded-xl text-sm font-medium flex items-start gap-3 relative overflow-hidden"
                    style={{ 
                      backgroundColor: '#FEF2F2',
                      color: '#DC2626',
                      border: '1px solid #FECACA',
                      animation: 'shake 0.5s ease-in-out'
                    }}
                  >
                    <Shield className="w-4 h-4 flex-shrink-0 mt-0.5" />
                    <span>{error}</span>
                  </div>
                )}

                {/* Form */}
                <form className="space-y-5" onSubmit={handleSubmit}>
                  {/* New Password Field */}
                  <div className="space-y-2">
                    <label 
                      htmlFor="password" 
                      className="block text-sm font-semibold"
                      style={{ color: '#374151' }}
                    >
                      New Password
                    </label>
                    <div className="relative group">
                      <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none z-10">
                        <Lock className="h-5 w-5 transition-all duration-300" style={{ color: '#9CA3AF' }} />
                      </div>
                      <input
                        id="password"
                        name="password"
                        type="password"
                        required
                        disabled={!token || !uidb64}
                        className="w-full pl-12 pr-4 py-3.5 rounded-xl border text-sm font-medium focus:outline-none transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed"
                        style={{ 
                          backgroundColor: '#F9FAFB',
                          borderColor: '#E5E7EB',
                          color: '#1A1A1A'
                        }}
                        placeholder="••••••••"
                        value={passwords.password}
                        onChange={handleChange}
                        onFocus={(e) => {
                          if (token && uidb64) {
                            e.currentTarget.style.borderColor = '#E42527';
                            e.currentTarget.style.backgroundColor = '#FFFFFF';
                            e.currentTarget.style.boxShadow = '0 0 0 4px rgba(228, 37, 39, 0.1)';
                            e.currentTarget.style.transform = 'translateY(-2px)';
                            e.currentTarget.previousSibling.firstChild.style.color = '#E42527';
                            e.currentTarget.previousSibling.firstChild.style.transform = 'scale(1.1)';
                          }
                        }}
                        onBlur={(e) => {
                          e.currentTarget.style.borderColor = '#E5E7EB';
                          e.currentTarget.style.backgroundColor = '#F9FAFB';
                          e.currentTarget.style.boxShadow = 'none';
                          e.currentTarget.style.transform = 'translateY(0)';
                          e.currentTarget.previousSibling.firstChild.style.color = '#9CA3AF';
                          e.currentTarget.previousSibling.firstChild.style.transform = 'scale(1)';
                        }}
                      />
                    </div>
                    {/* Password Strength Indicator */}
                    {passwords.password && (
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-medium" style={{ color: '#6B7280' }}>
                            Password strength
                          </span>
                          <span className="text-xs font-bold" style={{ color: passwordStrength.color }}>
                            {passwordStrength.label}
                          </span>
                        </div>
                        <div className="w-full h-1.5 bg-gray-200 rounded-full overflow-hidden">
                          <div 
                            className="h-full transition-all duration-300 rounded-full"
                            style={{ 
                              width: `${passwordStrength.strength}%`,
                              backgroundColor: passwordStrength.color
                            }}
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Confirm Password Field */}
                  <div className="space-y-2">
                    <label 
                      htmlFor="password2" 
                      className="block text-sm font-semibold"
                      style={{ color: '#374151' }}
                    >
                      Confirm New Password
                    </label>
                    <div className="relative group">
                      <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none z-10">
                        <Lock className="h-5 w-5 transition-all duration-300" style={{ color: '#9CA3AF' }} />
                      </div>
                      {passwords.password2 && passwords.password === passwords.password2 && (
                        <div className="absolute inset-y-0 right-0 pr-4 flex items-center z-10">
                          <CheckCircle2 className="h-5 w-5" style={{ color: '#10b981' }} />
                        </div>
                      )}
                      <input
                        id="password2"
                        name="password2"
                        type="password"
                        required
                        disabled={!token || !uidb64}
                        className="w-full pl-12 pr-4 py-3.5 rounded-xl border text-sm font-medium focus:outline-none transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed"
                        style={{ 
                          backgroundColor: '#F9FAFB',
                          borderColor: '#E5E7EB',
                          color: '#1A1A1A'
                        }}
                        placeholder="••••••••"
                        value={passwords.password2}
                        onChange={handleChange}
                        onFocus={(e) => {
                          if (token && uidb64) {
                            e.currentTarget.style.borderColor = '#E42527';
                            e.currentTarget.style.backgroundColor = '#FFFFFF';
                            e.currentTarget.style.boxShadow = '0 0 0 4px rgba(228, 37, 39, 0.1)';
                            e.currentTarget.style.transform = 'translateY(-2px)';
                            e.currentTarget.previousSibling.firstChild.style.color = '#E42527';
                            e.currentTarget.previousSibling.firstChild.style.transform = 'scale(1.1)';
                          }
                        }}
                        onBlur={(e) => {
                          e.currentTarget.style.borderColor = '#E5E7EB';
                          e.currentTarget.style.backgroundColor = '#F9FAFB';
                          e.currentTarget.style.boxShadow = 'none';
                          e.currentTarget.style.transform = 'translateY(0)';
                          e.currentTarget.previousSibling.firstChild.style.color = '#9CA3AF';
                          e.currentTarget.previousSibling.firstChild.style.transform = 'scale(1)';
                        }}
                      />
                    </div>
                  </div>

                  {/* Submit Button */}
                  <button
                    type="submit"
                    disabled={isLoading || !token || !uidb64}
                    className="w-full py-4 px-4 rounded-xl text-sm font-bold transition-all duration-300 disabled:opacity-70 disabled:cursor-not-allowed flex items-center justify-center gap-2.5 group relative overflow-hidden mt-6"
                    style={{ 
                      background: (isLoading || !token || !uidb64)
                        ? 'linear-gradient(135deg, #F3F4F6 0%, #E5E7EB 100%)' 
                        : 'linear-gradient(135deg, #E42527 0%, #C71E23 100%)',
                      color: (isLoading || !token || !uidb64) ? '#9CA3AF' : '#FFFFFF',
                      boxShadow: (isLoading || !token || !uidb64)
                        ? 'none' 
                        : '0 4px 15px 0 rgba(228, 37, 39, 0.3)',
                    }}
                    onMouseEnter={(e) => {
                      if (!isLoading && token && uidb64) {
                        e.currentTarget.style.transform = 'translateY(-2px)';
                        e.currentTarget.style.boxShadow = '0 8px 25px 0 rgba(228, 37, 39, 0.4)';
                      }
                    }}
                    onMouseLeave={(e) => {
                      if (!isLoading && token && uidb64) {
                        e.currentTarget.style.transform = 'translateY(0)';
                        e.currentTarget.style.boxShadow = '0 4px 15px 0 rgba(228, 37, 39, 0.3)';
                      }
                    }}
                  >
                    <div 
                      className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300"
                      style={{
                        background: 'linear-gradient(90deg, transparent 0%, rgba(255, 255, 255, 0.2) 50%, transparent 100%)',
                        backgroundSize: '200% 100%',
                        animation: 'shimmer 2s ease infinite'
                      }}
                    />
                    {isLoading ? (
                      <>
                        <Loader2 className="w-5 h-5 animate-spin" />
                        <span className="relative">Resetting...</span>
                      </>
                    ) : (
                      <>
                        <Key className="w-5 h-5 relative" />
                        <span className="relative">Reset Password</span>
                        <ArrowRight className="w-5 h-5 transition-transform group-hover:translate-x-1 relative" />
                      </>
                    )}
                  </button>
                </form>

                {/* Footer - Back to Login */}
                <div className="mt-8 pt-6 border-t text-center" style={{ borderColor: '#E5E7EB' }}>
                  <p className="text-sm font-medium" style={{ color: '#6B7280' }}>
                    <Link 
                      to="/login" 
                      className="font-bold transition-all hover:underline relative inline-block group"
                      style={{ color: '#E42527' }}
                    >
                      Back to login
                      <span 
                        className="absolute -bottom-0.5 left-0 w-0 h-0.5 transition-all duration-300 group-hover:w-full"
                        style={{ backgroundColor: '#E42527' }}
                      />
                    </Link>
                  </p>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Security Badge */}
        <div className="mt-6 flex items-center justify-center gap-2 text-white/90 text-xs font-medium">
          <Shield className="w-4 h-4" />
          <span>Secured password reset process</span>
        </div>
      </div>

      {/* CSS Animations */}
      <style>{`
        @keyframes gradientShift {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.8; }
        }

        @keyframes float {
          0%, 100% { 
            transform: translateY(0) translateX(0); 
            opacity: 0.3;
          }
          50% { 
            transform: translateY(-20px) translateX(10px); 
            opacity: 0.6;
          }
        }

        @keyframes slideUp {
          from {
            opacity: 0;
            transform: translateY(30px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        @keyframes gradientSlide {
          0% { background-position: 0% 50%; }
          50% { background-position: 100% 50%; }
          100% { background-position: 0% 50%; }
        }

        @keyframes logoFloat {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-5px); }
        }

        @keyframes shake {
          0%, 100% { transform: translateX(0); }
          25% { transform: translateX(-5px); }
          75% { transform: translateX(5px); }
        }

        @keyframes shimmer {
          0% { background-position: -200% 0; }
          100% { background-position: 200% 0; }
        }

        @keyframes fadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }

        @keyframes scaleIn {
          from {
            opacity: 0;
            transform: scale(0.8);
          }
          to {
            opacity: 1;
            transform: scale(1);
          }
        }
      `}</style>
    </div>
  );
};

export default PasswordResetConfirm;