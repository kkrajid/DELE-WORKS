import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { authService } from "../services/api";
import { toast } from "react-toastify";
import logo from "../assets/nexus_logo.svg";
import loginBackgroundVideo from "../assets/Abstract_Waves_Video_Generation.mp4";
import { Mail, Lock, ArrowRight, Loader2, Shield, Sparkles, UserPlus, CheckCircle2 } from "lucide-react";

const Register = () => {
  const [userData, setUserData] = useState({
    email: "",
    password: "",
    password2: "", // Backend expects password2 for confirmation
  });
  const [isLoading, setIsLoading] = useState(false);
  const [errors, setErrors] = useState({});
  const [isVideoLoaded, setIsVideoLoaded] = useState(false);
  const navigate = useNavigate();

  const handleChange = (e) => {
    const { name, value } = e.target;
    setUserData((prev) => ({
      ...prev,
      [name]: value,
    }));
    // Clear error for this field when user starts typing
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: "" }));
    }
  };

  const validateForm = () => {
    const newErrors = {};

    if (!userData.email) newErrors.email = "Email is required";
    if (!userData.password) newErrors.password = "Password is required";
    if (userData.password.length < 8) {
      newErrors.password = "Password must be at least 8 characters long";
    }
    if (userData.password !== userData.password2) {
      newErrors.password2 = "Passwords do not match";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!validateForm()) return;

    setIsLoading(true);

    try {
      const response = await authService.register(userData);
      toast.success(response?.message || "Registration successful! Please check your email for verification.");
      navigate("/login");
    } catch (err) {
      const errorData = err.response?.data;
      
      // Handle API validation errors
      if (errorData) {
        const apiErrors = {};
        // Handle different error formats
        if (errorData.email) apiErrors.email = Array.isArray(errorData.email) ? errorData.email[0] : errorData.email;
        if (errorData.password) apiErrors.password = Array.isArray(errorData.password) ? errorData.password[0] : errorData.password;
        if (errorData.password2) apiErrors.password2 = Array.isArray(errorData.password2) ? errorData.password2[0] : errorData.password2;
        if (errorData.error && !apiErrors.email && !apiErrors.password) {
          // Generic error message
          toast.error(errorData.error);
        } else {
          setErrors(apiErrors);
          toast.error("Registration failed. Please check the form for errors.");
        }
      } else {
        toast.error("Registration failed. Please try again later.");
      }
    } finally {
      setIsLoading(false);
    }
  };

  // Password strength indicator
  const getPasswordStrength = () => {
    const password = userData.password;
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
      
      {/* Glassmorphism Registration Card */}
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
              Join Nexus
            </h1>
            
            <p className="text-sm font-medium" style={{ color: '#6B7280' }}>
              Create your account to get started
            </p>
          </div>

          <div className="px-8 pb-8">
            {/* Form */}
            <form className="space-y-5" onSubmit={handleSubmit}>
              {/* Email Field */}
              <div className="space-y-2">
                <label 
                  htmlFor="email" 
                  className="block text-sm font-semibold"
                  style={{ color: '#374151' }}
                >
                  Email Address
                </label>
                <div className="relative group">
                  <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none z-10">
                    <Mail className="h-5 w-5 transition-all duration-300" style={{ color: '#9CA3AF' }} />
                  </div>
                  <input
                    id="email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    required
                    className="w-full pl-12 pr-4 py-3.5 rounded-xl border text-sm font-medium focus:outline-none transition-all duration-300"
                    style={{ 
                      backgroundColor: '#F9FAFB',
                      borderColor: errors.email ? '#DC2626' : '#E5E7EB',
                      color: '#1A1A1A'
                    }}
                    placeholder="name@company.com"
                    value={userData.email}
                    onChange={handleChange}
                    onFocus={(e) => {
                      e.currentTarget.style.borderColor = errors.email ? '#DC2626' : '#E42527';
                      e.currentTarget.style.backgroundColor = '#FFFFFF';
                      e.currentTarget.style.boxShadow = errors.email 
                        ? '0 0 0 4px rgba(220, 38, 38, 0.1)' 
                        : '0 0 0 4px rgba(228, 37, 39, 0.1)';
                      e.currentTarget.style.transform = 'translateY(-2px)';
                      e.currentTarget.previousSibling.firstChild.style.color = errors.email ? '#DC2626' : '#E42527';
                      e.currentTarget.previousSibling.firstChild.style.transform = 'scale(1.1)';
                    }}
                    onBlur={(e) => {
                      e.currentTarget.style.borderColor = errors.email ? '#DC2626' : '#E5E7EB';
                      e.currentTarget.style.backgroundColor = '#F9FAFB';
                      e.currentTarget.style.boxShadow = 'none';
                      e.currentTarget.style.transform = 'translateY(0)';
                      e.currentTarget.previousSibling.firstChild.style.color = '#9CA3AF';
                      e.currentTarget.previousSibling.firstChild.style.transform = 'scale(1)';
                    }}
                  />
                </div>
                {errors.email && (
                  <p className="text-xs font-medium flex items-center gap-1.5" style={{ color: '#DC2626' }}>
                    <Shield className="w-3 h-3" />
                    {errors.email}
                  </p>
                )}
              </div>

              {/* Password Field */}
              <div className="space-y-2">
                <label 
                  htmlFor="password" 
                  className="block text-sm font-semibold"
                  style={{ color: '#374151' }}
                >
                  Password
                </label>
                <div className="relative group">
                  <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none z-10">
                    <Lock className="h-5 w-5 transition-all duration-300" style={{ color: '#9CA3AF' }} />
                  </div>
                  <input
                    id="password"
                    name="password"
                    type="password"
                    autoComplete="new-password"
                    required
                    className="w-full pl-12 pr-4 py-3.5 rounded-xl border text-sm font-medium focus:outline-none transition-all duration-300"
                    style={{ 
                      backgroundColor: '#F9FAFB',
                      borderColor: errors.password ? '#DC2626' : '#E5E7EB',
                      color: '#1A1A1A'
                    }}
                    placeholder="••••••••"
                    value={userData.password}
                    onChange={handleChange}
                    onFocus={(e) => {
                      e.currentTarget.style.borderColor = errors.password ? '#DC2626' : '#E42527';
                      e.currentTarget.style.backgroundColor = '#FFFFFF';
                      e.currentTarget.style.boxShadow = errors.password 
                        ? '0 0 0 4px rgba(220, 38, 38, 0.1)' 
                        : '0 0 0 4px rgba(228, 37, 39, 0.1)';
                      e.currentTarget.style.transform = 'translateY(-2px)';
                      e.currentTarget.previousSibling.firstChild.style.color = errors.password ? '#DC2626' : '#E42527';
                      e.currentTarget.previousSibling.firstChild.style.transform = 'scale(1.1)';
                    }}
                    onBlur={(e) => {
                      e.currentTarget.style.borderColor = errors.password ? '#DC2626' : '#E5E7EB';
                      e.currentTarget.style.backgroundColor = '#F9FAFB';
                      e.currentTarget.style.boxShadow = 'none';
                      e.currentTarget.style.transform = 'translateY(0)';
                      e.currentTarget.previousSibling.firstChild.style.color = '#9CA3AF';
                      e.currentTarget.previousSibling.firstChild.style.transform = 'scale(1)';
                    }}
                  />
                </div>
                {/* Password Strength Indicator */}
                {userData.password && (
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
                {errors.password && (
                  <p className="text-xs font-medium flex items-center gap-1.5" style={{ color: '#DC2626' }}>
                    <Shield className="w-3 h-3" />
                    {errors.password}
                  </p>
                )}
              </div>

              {/* Confirm Password Field */}
              <div className="space-y-2">
                <label 
                  htmlFor="password2" 
                  className="block text-sm font-semibold"
                  style={{ color: '#374151' }}
                >
                  Confirm Password
                </label>
                <div className="relative group">
                  <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none z-10">
                    <Lock className="h-5 w-5 transition-all duration-300" style={{ color: '#9CA3AF' }} />
                  </div>
                  {userData.password2 && userData.password === userData.password2 && (
                    <div className="absolute inset-y-0 right-0 pr-4 flex items-center z-10">
                      <CheckCircle2 className="h-5 w-5" style={{ color: '#10b981' }} />
                    </div>
                  )}
                  <input
                    id="password2"
                    name="password2"
                    type="password"
                    autoComplete="new-password"
                    required
                    className="w-full pl-12 pr-4 py-3.5 rounded-xl border text-sm font-medium focus:outline-none transition-all duration-300"
                    style={{ 
                      backgroundColor: '#F9FAFB',
                      borderColor: errors.password2 ? '#DC2626' : '#E5E7EB',
                      color: '#1A1A1A'
                    }}
                    placeholder="••••••••"
                    value={userData.password2}
                    onChange={handleChange}
                    onFocus={(e) => {
                      e.currentTarget.style.borderColor = errors.password2 ? '#DC2626' : '#E42527';
                      e.currentTarget.style.backgroundColor = '#FFFFFF';
                      e.currentTarget.style.boxShadow = errors.password2 
                        ? '0 0 0 4px rgba(220, 38, 38, 0.1)' 
                        : '0 0 0 4px rgba(228, 37, 39, 0.1)';
                      e.currentTarget.style.transform = 'translateY(-2px)';
                      e.currentTarget.previousSibling.firstChild.style.color = errors.password2 ? '#DC2626' : '#E42527';
                      e.currentTarget.previousSibling.firstChild.style.transform = 'scale(1.1)';
                    }}
                    onBlur={(e) => {
                      e.currentTarget.style.borderColor = errors.password2 ? '#DC2626' : '#E5E7EB';
                      e.currentTarget.style.backgroundColor = '#F9FAFB';
                      e.currentTarget.style.boxShadow = 'none';
                      e.currentTarget.style.transform = 'translateY(0)';
                      e.currentTarget.previousSibling.firstChild.style.color = '#9CA3AF';
                      e.currentTarget.previousSibling.firstChild.style.transform = 'scale(1)';
                    }}
                  />
                </div>
                {errors.password2 && (
                  <p className="text-xs font-medium flex items-center gap-1.5" style={{ color: '#DC2626' }}>
                    <Shield className="w-3 h-3" />
                    {errors.password2}
                  </p>
                )}
              </div>

              {/* Submit Button with Gradient */}
              <button
                type="submit"
                disabled={isLoading}
                className="w-full py-4 px-4 rounded-xl text-sm font-bold transition-all duration-300 disabled:opacity-70 disabled:cursor-not-allowed flex items-center justify-center gap-2.5 group relative overflow-hidden mt-6"
                style={{ 
                  background: isLoading 
                    ? 'linear-gradient(135deg, #F3F4F6 0%, #E5E7EB 100%)' 
                    : 'linear-gradient(135deg, #E42527 0%, #C71E23 100%)',
                  color: isLoading ? '#9CA3AF' : '#FFFFFF',
                  boxShadow: isLoading 
                    ? 'none' 
                    : '0 4px 15px 0 rgba(228, 37, 39, 0.3)',
                }}
                onMouseEnter={(e) => {
                  if (!isLoading) {
                    e.currentTarget.style.transform = 'translateY(-2px)';
                    e.currentTarget.style.boxShadow = '0 8px 25px 0 rgba(228, 37, 39, 0.4)';
                  }
                }}
                onMouseLeave={(e) => {
                  if (!isLoading) {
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
                    <span className="relative">Creating account...</span>
                  </>
                ) : (
                  <>
                    <UserPlus className="w-5 h-5 relative" />
                    <span className="relative">Create Account</span>
                    <ArrowRight className="w-5 h-5 transition-transform group-hover:translate-x-1 relative" />
                  </>
                )}
              </button>
            </form>

            {/* Footer - Login Link */}
            <div className="mt-8 pt-6 border-t text-center" style={{ borderColor: '#E5E7EB' }}>
              <p className="text-sm font-medium" style={{ color: '#6B7280' }}>
                Already have an account?{" "}
                <Link 
                  to="/login" 
                  className="font-bold transition-all hover:underline relative inline-block group"
                  style={{ color: '#E42527' }}
                >
                  Sign in
                  <span 
                    className="absolute -bottom-0.5 left-0 w-0 h-0.5 transition-all duration-300 group-hover:w-full"
                    style={{ backgroundColor: '#E42527' }}
                  />
                </Link>
              </p>
            </div>
          </div>
        </div>

        {/* Security Badge */}
        <div className="mt-6 flex items-center justify-center gap-2 text-white/90 text-xs font-medium">
          <Shield className="w-4 h-4" />
          <span>Your data is protected with enterprise-grade security</span>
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

        @keyframes shimmer {
          0% { background-position: -200% 0; }
          100% { background-position: 200% 0; }
        }
      `}</style>
    </div>
  );
};

export default Register;