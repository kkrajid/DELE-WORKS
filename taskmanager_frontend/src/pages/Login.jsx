import { useState, useEffect } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { authService } from "../services/api";
import { toast } from "react-toastify";
import logo from "../assets/nexus_logo.svg";
import loginBackgroundVideo from "../assets/Abstract_Waves_Video_Generation.mp4";
import { Mail, Lock, ArrowRight, Loader2, Shield, Sparkles } from "lucide-react";

const Login = () => {
  const [credentials, setCredentials] = useState({
    email: "",
    password: "",
  });
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [isVideoLoaded, setIsVideoLoaded] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    // Redirect to dashboard if already authenticated
    const token = localStorage.getItem('access_token');
    if (token) {
      navigate("/", { replace: true });
      return;
    }

    // Show verification success message if redirected from email verification
    const queryParams = new URLSearchParams(location.search);
    if (queryParams.get("verified") === "true") {
      toast.success("Your email has been verified! Please log in.");
    }
  }, [location, navigate]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setCredentials((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    setError("");

    try {
      const loginResponse = await authService.login(credentials);
      
      // Verify login was successful
      if (!loginResponse || !loginResponse.token) {
        throw new Error('Login failed: Invalid response from server');
      }
      
      // Verify token was stored
      const storedToken = localStorage.getItem('access_token');
      if (!storedToken) {
        throw new Error('Login failed: Token was not stored');
      }
      
      // Log token storage success
      if (import.meta.env.DEV) {
        console.log('[Login Success] Token stored:', {
          tokenLength: storedToken.length,
          tokenPreview: storedToken.substring(0, 30) + '...',
          user: loginResponse.user?.email
        });
      }
      
      toast.success("Login successful!");
      
      // Small delay to ensure token is available for next request
      await new Promise(resolve => setTimeout(resolve, 300));
      
      // Final verification before navigation
      const finalTokenCheck = localStorage.getItem('access_token');
      if (!finalTokenCheck || finalTokenCheck !== storedToken) {
        console.error('[Login] Token mismatch after delay', {
          original: storedToken?.substring(0, 20),
          final: finalTokenCheck?.substring(0, 20)
        });
        throw new Error('Token was lost after storage. Please try again.');
      }
      
      // Navigate to dashboard
      navigate("/", { replace: true });
    } catch (err) {
      console.error('[Login Component Error]', {
        message: err.message,
        response: err.response?.data,
        status: err.response?.status,
        error: err
      });
      
      // Handle different error types based on response codes and messages
      if (err.response) {
        const { status, data } = err.response;
        
        // Get error code and message
        const errorCode = data?.code || "";
        const errorMessage = data?.error || data?.message || "Login failed. Please check your credentials.";
        
        // Set appropriate user-friendly error message based on error code
        switch (errorCode) {
          case "email_not_verified":
          case "account_not_verified":
            setError("Your email is not verified. Please check your inbox or request a new verification email.");
            break;
          case "account_locked":
            setError("Your account has been temporarily locked due to multiple failed login attempts. Please try again after 30 minutes.");
            break;
          case "account_deactivated":
            setError("Your account has been deactivated. Please contact support for assistance.");
            break;
          case "server_error":
            setError("A server error occurred. Please try again later.");
            break;
          case "login_error":
            setError("An error occurred during login. Please try again.");
            break;
          case "invalid_credentials":
            setError("Invalid email or password. Please check your credentials.");
            break;
          default:
            // Handle based on HTTP status if specific code not available
            if (status === 401) {
              setError("Invalid email or password. Please check your credentials.");
            } else if (status === 423) {
              setError("Your account is temporarily locked. Please try again later.");
            } else if (status === 403) {
              setError("Access forbidden. Your account may be deactivated or not verified.");
            } else if (status === 500) {
              setError("Server error. Please try again later.");
            } else {
              setError(errorMessage || "An unexpected error occurred. Please try again.");
            }
        }
        
        // Show toast notification with the same error
        toast.error(errorMessage || "Login failed. Please check your credentials.");
      } else if (err.message) {
        // Client-side error (like token storage failure)
        const errorMsg = err.message;
        setError(errorMsg);
        toast.error(errorMsg);
        console.error('[Login] Client-side error:', errorMsg);
      } else {
        // Network error or other client-side issue
        const networkError = "Unable to connect to the server. Please check your internet connection and ensure the backend is running.";
        setError(networkError);
        toast.error("Connection error. Please try again later.");
        console.error('[Login] Network error:', err);
      }
    } finally {
      setIsLoading(false);
    }
  };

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
      
      {/* Glassmorphism Login Card */}
      <div 
        className="w-full max-w-[440px] relative z-10 transition-all duration-500 hover:scale-[1.02]"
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
              Welcome Back
            </h1>
            
            <p className="text-sm font-medium" style={{ color: '#6B7280' }}>
              Sign in to access your <span style={{ color: '#E42527', fontWeight: 600 }}>Nexus</span> workspace
            </p>
          </div>

          <div className="px-8 pb-8">
            {/* Error Message with Animation */}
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
                <div 
                  className="absolute inset-0 opacity-10"
                  style={{
                    background: 'linear-gradient(90deg, transparent 0%, #DC2626 50%, transparent 100%)',
                    backgroundSize: '200% 100%',
                    animation: 'shimmer 2s ease infinite'
                  }}
                />
                <Shield className="w-4 h-4 flex-shrink-0 mt-0.5" />
                <span className="relative">{error}</span>
              </div>
            )}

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
                      borderColor: '#E5E7EB',
                      color: '#1A1A1A'
                    }}
                    placeholder="name@company.com"
                    value={credentials.email}
                    onChange={handleChange}
                    onFocus={(e) => {
                      e.currentTarget.style.borderColor = '#E42527';
                      e.currentTarget.style.backgroundColor = '#FFFFFF';
                      e.currentTarget.style.boxShadow = '0 0 0 4px rgba(228, 37, 39, 0.1)';
                      e.currentTarget.style.transform = 'translateY(-2px)';
                      e.currentTarget.previousSibling.firstChild.style.color = '#E42527';
                      e.currentTarget.previousSibling.firstChild.style.transform = 'scale(1.1)';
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
                    autoComplete="current-password"
                    required
                    className="w-full pl-12 pr-4 py-3.5 rounded-xl border text-sm font-medium focus:outline-none transition-all duration-300"
                    style={{ 
                      backgroundColor: '#F9FAFB',
                      borderColor: '#E5E7EB',
                      color: '#1A1A1A'
                    }}
                    placeholder="••••••••"
                    value={credentials.password}
                    onChange={handleChange}
                    onFocus={(e) => {
                      e.currentTarget.style.borderColor = '#E42527';
                      e.currentTarget.style.backgroundColor = '#FFFFFF';
                      e.currentTarget.style.boxShadow = '0 0 0 4px rgba(228, 37, 39, 0.1)';
                      e.currentTarget.style.transform = 'translateY(-2px)';
                      e.currentTarget.previousSibling.firstChild.style.color = '#E42527';
                      e.currentTarget.previousSibling.firstChild.style.transform = 'scale(1.1)';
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

              {/* Remember Me & Forgot Password */}
              <div className="flex items-center justify-between pt-1">
                <div className="flex items-center group cursor-pointer">
                  <input
                    id="remember-me"
                    name="remember-me"
                    type="checkbox"
                    className="h-4 w-4 rounded-md border cursor-pointer transition-all"
                    style={{ 
                      borderColor: '#D1D5DB',
                      color: '#E42527',
                      accentColor: '#E42527'
                    }}
                  />
                  <label 
                    htmlFor="remember-me" 
                    className="ml-2.5 block text-sm font-medium cursor-pointer select-none transition-colors"
                    style={{ color: '#6B7280' }}
                  >
                    Remember me
                  </label>
                </div>

                <Link 
                  to="/password-reset" 
                  className="text-sm font-semibold transition-all hover:underline relative group"
                  style={{ color: '#E42527' }}
                >
                  Forgot password?
                  <span 
                    className="absolute -bottom-1 left-0 w-0 h-0.5 transition-all duration-300 group-hover:w-full"
                    style={{ backgroundColor: '#E42527' }}
                  />
                </Link>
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
                    <span className="relative">Signing in...</span>
                  </>
                ) : (
                  <>
                    <span className="relative">Sign in to Dashboard</span>
                    <ArrowRight className="w-5 h-5 transition-transform group-hover:translate-x-1 relative" />
                  </>
                )}
              </button>
            </form>

            {/* Footer - Register */}
            <div className="mt-8 pt-6 border-t text-center" style={{ borderColor: '#E5E7EB' }}>
              <p className="text-sm font-medium" style={{ color: '#6B7280' }}>
                Don't have an account?{" "}
                <Link 
                  to="/register" 
                  className="font-bold transition-all hover:underline relative inline-block group"
                  style={{ color: '#E42527' }}
                >
                  Create account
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
          <span>Secured with enterprise-grade encryption</span>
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
      `}</style>
    </div>
  );
};

export default Login;