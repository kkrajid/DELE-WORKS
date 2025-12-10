import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { toast } from "react-toastify";
import { api } from "../services/api";
import logo from "../assets/nexus_logo.svg";
import loginBackgroundVideo from "../assets/Abstract_Waves_Video_Generation.mp4";
import { Loader2, Shield, Sparkles, CheckCircle2, XCircle, Mail } from "lucide-react";

const EmailVerification = () => {
  const { uidb64, token } = useParams();
  const navigate = useNavigate();
  const [status, setStatus] = useState('verifying'); // verifying, success, error
  const [message, setMessage] = useState('');
  const [isVideoLoaded, setIsVideoLoaded] = useState(false);

  useEffect(() => {
    const verifyEmail = async () => {
      try {
        const response = await api.get(`/auth/verify-email/${uidb64}/${token}/`);
        setStatus('success');
        setMessage(response.data?.message || "Email verified successfully!");
        toast.success(response.data?.message || "Email verified successfully!");
        
        setTimeout(() => {
          navigate("/login?verified=true");
        }, 3000);
      } catch (err) {
        const errorData = err.response?.data;
        const errorCode = errorData?.code;
        const errorMessage = errorData?.error || errorData?.message || errorData?.detail;
        
        setStatus('error');
        
        if (errorCode === "invalid_token" || errorMessage?.includes("invalid") || errorMessage?.includes("expired")) {
          setMessage("Verification link is invalid or expired. Please request a new one.");
          toast.error("Verification link is invalid or expired. Please request a new one.");
          setTimeout(() => {
            navigate(`/resend-verification?email=${errorData?.email || ""}&uid=${uidb64}`);
          }, 3000);
        } else if (errorCode === "already_verified" || errorMessage?.includes("already verified")) {
          setMessage("Email is already verified.");
          toast.info("Email is already verified.");
          setTimeout(() => {
            navigate("/login?verified=true");
          }, 3000);
        } else {
          setMessage(errorMessage || "Failed to verify email. Please try again.");
          toast.error(errorMessage || "Failed to verify email. Please try again.");
          setTimeout(() => {
            navigate("/resend-verification");
          }, 3000);
        }
      }
    };

    verifyEmail();
  }, [uidb64, token, navigate]);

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
        className="w-full max-w-[440px] relative z-10 transition-all duration-500"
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
              {status === 'verifying' && "Verifying Email"}
              {status === 'success' && "Email Verified!"}
              {status === 'error' && "Verification Failed"}
            </h1>
            
            <p className="text-sm font-medium" style={{ color: '#6B7280' }}>
              {status === 'verifying' && "Please wait while we verify your email"}
              {status === 'success' && "Your account is now active"}
              {status === 'error' && "We couldn't verify your email"}
            </p>
          </div>

          <div className="px-8 pb-8">
            <div className="space-y-6" style={{ animation: 'fadeIn 0.5s ease-out' }}>
              {/* Status Icon */}
              <div className="flex justify-center">
                <div 
                  className="relative"
                  style={{
                    animation: status === 'verifying' ? 'pulse 2s ease-in-out infinite' : 'scaleIn 0.5s ease-out'
                  }}
                >
                  {status === 'verifying' && (
                    <>
                      <div 
                        className="absolute inset-0 rounded-full blur-xl"
                        style={{ 
                          background: 'linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)',
                          opacity: 0.3,
                        }}
                      />
                      <div 
                        className="relative w-20 h-20 rounded-full flex items-center justify-center"
                        style={{ 
                          background: 'linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)',
                        }}
                      >
                        <Loader2 className="w-10 h-10 text-white animate-spin" />
                      </div>
                    </>
                  )}
                  
                  {status === 'success' && (
                    <>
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
                    </>
                  )}
                  
                  {status === 'error' && (
                    <>
                      <div 
                        className="absolute inset-0 rounded-full blur-xl"
                        style={{ 
                          background: 'linear-gradient(135deg, #ef4444 0%, #dc2626 100%)',
                          opacity: 0.3,
                        }}
                      />
                      <div 
                        className="relative w-20 h-20 rounded-full flex items-center justify-center"
                        style={{ 
                          background: 'linear-gradient(135deg, #ef4444 0%, #dc2626 100%)',
                        }}
                      >
                        <XCircle className="w-10 h-10 text-white" />
                      </div>
                    </>
                  )}
                </div>
              </div>

              {/* Status Message */}
              <div 
                className="text-center space-y-3 px-4 py-5 rounded-xl"
                style={{
                  background: status === 'success' 
                    ? 'linear-gradient(135deg, rgba(16, 185, 129, 0.1) 0%, rgba(5, 150, 105, 0.1) 100%)'
                    : status === 'error'
                    ? 'linear-gradient(135deg, rgba(239, 68, 68, 0.1) 0%, rgba(220, 38, 38, 0.1) 100%)'
                    : 'linear-gradient(135deg, rgba(59, 130, 246, 0.1) 0%, rgba(37, 99, 235, 0.1) 100%)',
                  border: status === 'success' 
                    ? '1px solid rgba(16, 185, 129, 0.2)'
                    : status === 'error'
                    ? '1px solid rgba(239, 68, 68, 0.2)'
                    : '1px solid rgba(59, 130, 246, 0.2)'
                }}
              >
                <div className="flex items-center justify-center gap-2">
                  <Mail className="w-5 h-5" style={{ 
                    color: status === 'success' ? '#059669' : status === 'error' ? '#dc2626' : '#2563eb'
                  }} />
                  <p className="text-sm font-semibold" style={{ 
                    color: status === 'success' ? '#059669' : status === 'error' ? '#dc2626' : '#2563eb'
                  }}>
                    {status === 'verifying' && "Verifying your email address..."}
                    {status === 'success' && "Email verified successfully!"}
                    {status === 'error' && "Verification unsuccessful"}
                  </p>
                </div>
                
                {message && (
                  <p className="text-sm" style={{ color: '#6B7280' }}>
                    {message}
                  </p>
                )}
                
                <p className="text-xs" style={{ color: '#9CA3AF' }}>
                  {status === 'verifying' && "This will only take a moment..."}
                  {status === 'success' && "Redirecting to login page..."}
                  {status === 'error' && "Redirecting..."}
                </p>
              </div>

              {/* Loading Animation */}
              {status !== 'verifying' && (
                <div className="flex justify-center">
                  <Loader2 className="w-8 h-8 animate-spin" style={{ color: '#E42527' }} />
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Security Badge */}
        <div className="mt-6 flex items-center justify-center gap-2 text-white/90 text-xs font-medium">
          <Shield className="w-4 h-4" />
          <span>Secured email verification</span>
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

        @keyframes pulse {
          0%, 100% { 
            opacity: 1;
            transform: scale(1);
          }
          50% { 
            opacity: 0.8;
            transform: scale(1.05);
          }
        }
      `}</style>
    </div>
  );
};

export default EmailVerification;