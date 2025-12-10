import { useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { toast } from "react-toastify";

const PasswordResetRedirect = () => {
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    const queryParams = new URLSearchParams(location.search);
    const uidb64 = queryParams.get("uidb64");
    const token = queryParams.get("token");

    if (uidb64 && token) {
      navigate(`/password-reset-confirm/${uidb64}/${token}`, { replace: true });
    } else {
      toast.error("Invalid password reset link. Please request a new one.");
      navigate("/password-reset", { replace: true });
    }
  }, [location, navigate]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-neutral-900">
      <div className="text-white text-center">
        <div className="animate-spin rounded-full h-16 w-16 border-t-2 border-b-2 border-blue-500 mx-auto"></div>
        <p className="mt-4">Redirecting to password reset page...</p>
      </div>
    </div>
  );
};

export default PasswordResetRedirect;