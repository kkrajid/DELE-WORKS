import { useState } from "react"
import { Link } from "react-router-dom"
import { api } from "../services/api"
import { toast } from "react-toastify"

const ResendVerification = () => {
  const [email, setEmail] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [isSubmitted, setIsSubmitted] = useState(false)
  const [error, setError] = useState("")

  const handleSubmit = async (e) => {
    e.preventDefault()
    setIsLoading(true)
    setError("")

    try {
      await api.post("/auth/resend-verification/", { email })
      setIsSubmitted(true)
      toast.success("Verification email has been sent")
    } catch (err) {
      console.error("Resend verification error:", err)
      setError(err.response?.data?.detail || "Failed to send verification email. Please try again.")
      toast.error(err.response?.data?.detail || "Failed to send verification email")
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-neutral-900 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full space-y-8 bg-neutral-800 p-8 rounded-xl shadow-lg">
        <div>
          <h2 className="mt-6 text-center text-3xl font-extrabold text-white">Resend Verification Email</h2>
          <p className="mt-2 text-center text-sm text-neutral-400">
            Enter your email address and we'll send you a new verification link
          </p>
        </div>

        {isSubmitted ? (
          <div className="bg-green-900 text-white px-4 py-5 rounded-md text-center">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className="h-12 w-12 text-green-300 mx-auto mb-4"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
              />
            </svg>
            <h3 className="text-xl font-medium text-green-300 mb-2">Check your email</h3>
            <p className="mb-4">
              We've sent a verification link to <strong>{email}</strong>
            </p>
            <div className="mt-6">
              <Link to="/login" className="text-green-300 hover:text-green-200 font-medium">
                Return to login
              </Link>
            </div>
          </div>
        ) : (
          <>
            {error && <div className="bg-red-900 text-white px-4 py-3 rounded-md text-sm">{error}</div>}
            <form className="mt-8 space-y-6" onSubmit={handleSubmit}>
              <div>
                <label htmlFor="email" className="sr-only">
                  Email address
                </label>
                <input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  className="appearance-none relative block w-full px-3 py-3 border border-neutral-700 placeholder-neutral-500 text-white bg-neutral-700 rounded-md focus:outline-none focus:ring-blue-500 focus:border-blue-500 focus:z-10 sm:text-sm"
                  placeholder="Email address"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>

              <div>
                <button
                  type="submit"
                  disabled={isLoading}
                  className="group relative w-full flex justify-center py-3 px-4 border border-transparent text-sm font-medium rounded-md text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:bg-blue-400 disabled:cursor-not-allowed"
                >
                  {isLoading ? "Sending..." : "Resend verification email"}
                </button>
              </div>

              <div className="text-center">
                <Link to="/login" className="font-medium text-blue-500 hover:text-blue-400">
                  Back to login
                </Link>
              </div>
            </form>
          </>
        )}
      </div>
    </div>
  )
}

export default ResendVerification
