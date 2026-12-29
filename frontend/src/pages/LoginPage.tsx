import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { ArrowRight, Eye, EyeOff, Lock, Mail } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { ApiError } from '../lib/api'
import { Alert, BrandMark, Button } from '../components/ui'

export function LoginPage() {
  const { user, login } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  if (user) return <Navigate to={`/${user.role}`} replace />

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setError(null)
    setSubmitting(true)
    try {
      const loggedIn = await login(email, password)
      navigate(`/${loggedIn.role}`, { replace: true })
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to sign in')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center bg-canvas px-4 py-12 sm:px-6">
      {/* Subtle architectural background grid */}
      <div
        className="pointer-events-none fixed inset-0 bg-[linear-gradient(to_right,rgba(17,24,39,0.03)_1px,transparent_1px),linear-gradient(to_bottom,rgba(17,24,39,0.03)_1px,transparent_1px)] bg-[size:48px_48px] [mask-image:radial-gradient(ellipse_60%_55%_at_50%_45%,#000_60%,transparent_100%)]"
        aria-hidden="true"
      />

      <main className="relative z-10 w-full max-w-[420px] animate-fade-in">
        {/* Brand lockup */}
        <div className="mb-8 flex flex-col items-center text-center">
          <BrandMark className="h-10 w-10 rounded-xl" />
          <p className="mt-3 text-[16px] font-semibold tracking-[-0.02em] text-ink">Dockline</p>
          <p className="mt-0.5 text-[12.5px] text-muted">Smart warehouse management</p>
        </div>

        {/* Auth card */}
        <section className="rounded-2xl border border-line bg-surface p-7 shadow-[0_8px_30px_rgba(17,24,39,0.05)] sm:p-8">
          <div className="text-center">
            <h1 className="text-[22px] font-semibold tracking-[-0.025em] text-ink">Sign in</h1>
            <p className="mt-1.5 text-[13.5px] text-muted">
              Enter your credentials to access your account.
            </p>
          </div>

          <form onSubmit={(event) => void submit(event)} className="mt-6 space-y-4">
            {error && <Alert type="error">{error}</Alert>}

            <div>
              <label className="label" htmlFor="login-email">
                Work email
              </label>
              <div className="relative">
                <Mail
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
                  aria-hidden="true"
                />
                <input
                  id="login-email"
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  required
                  autoComplete="email"
                  placeholder="name@company.com"
                  className="input h-10 pl-9"
                />
              </div>
            </div>

            <div>
              <label className="label" htmlFor="login-password">
                Password
              </label>
              <div className="relative">
                <Lock
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
                  aria-hidden="true"
                />
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  className="input h-10 pl-9 pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((visible) => !visible)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-muted transition-colors hover:bg-gray-100 hover:text-ink"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <Button
              type="submit"
              variant="primary"
              loading={submitting}
              className="group mt-2 h-10 w-full text-[13.5px]"
            >
              Sign in
              <ArrowRight className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5" />
            </Button>
          </form>

          <p className="mt-6 border-t border-line pt-5 text-center text-[13px] text-muted">
            New carrier?{' '}
            <Link to="/register" className="font-medium text-accent hover:underline">
              Create a driver account
            </Link>
          </p>
        </section>

        <p className="mt-6 text-center text-[12px] text-muted">
          © {new Date().getFullYear()} Dockline
        </p>
      </main>
    </div>
  )
}
