// FL-MCP Gated User Dashboard.
// Protected customer vault: Supabase Google auth, license keys, credit balances,
// device seat revocations, key rotation, and 1-click client configuration.

import React, { useState, useEffect, useCallback } from 'react'
import type { NextPage } from 'next'
import Link from 'next/link'
import type { Session } from '@supabase/supabase-js'
import {
  Copy,
  Check,
  Eye,
  EyeOff,
  Laptop,
  Trash2,
  RefreshCw,
  Sparkles,
  ShieldCheck,
  AlertCircle,
  LogIn,
  LogOut,
} from 'lucide-react'
import { MainLayout } from '@/components/Layout/MainLayout'
import { CommandBlock } from '@/components/UI/CommandBlock'
import { Modal } from '@/components/UI/Modal'
import { WorldPage } from '@/components/UI/WorldPage'
import { API_BASE_URL } from '@/config/api'
import { SPONSORS_URL } from '@/config/site'
import { getSupabase, SUPABASE_CONFIGURED } from '@/config/supabase'
import { useLanguage } from '@/context/LanguageContext'
import { useCopyToClipboard } from '@/hooks/useCopyToClipboard'
import world from '@/styles/components/world-page.module.css'
import styles from '@/styles/pages/fl-mcp.module.css'

interface DeviceSeat {
  id: string
  full_id?: string
  name: string
  created_at?: number
  last_seen: number
}

interface LicenseData {
  license_id: string
  key: string
  plan: string
  status: string
  period_end: number | null
  seats_allowed: number
  balance: number
  devices: DeviceSeat[]
  costs: Record<string, number>
}

interface LicenseSummary {
  id: string
  plan: string
  status: string
  period_end: number | null
  seats_allowed: number
}

interface AccountOverview {
  email: string
  balance: number
  trial_used: boolean
  license: LicenseSummary | null
  key?: string
  devices: DeviceSeat[]
  costs: Record<string, number>
}

const STORAGE_KEY = 'crowncode_flmcp_license'

const FlMcpDashboardPage: NextPage = () => {
  const { t, language } = useLanguage()
  const isTr = language === 'tr'
  const P = t.flMcpPage
  const D = P.dashboard

  const [session, setSession] = useState<Session | null>(null)
  const [account, setAccount] = useState<AccountOverview | null>(null)
  const [license, setLicense] = useState<LicenseData | null>(null)
  const [loading, setLoading] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)
  const { copied, copyToClipboard } = useCopyToClipboard()
  const [rotateConfirmOpen, setRotateConfirmOpen] = useState(false)
  const [showKey, setShowKey] = useState(false)
  const [revokingId, setRevokingId] = useState<string | null>(null)

  const loadAccount = useCallback(async (token: string) => {
    setLoading(true)
    setErrorMsg(null)
    try {
      const res = await fetch(`${API_BASE_URL}/api/v1/flmcp/me`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      })
      if (!res.ok) {
        throw new Error(
          isTr
            ? 'Sunucudan hesap profili alınamadı.'
            : 'Could not fetch account profile from server.'
        )
      }
      const data: AccountOverview = await res.json()
      setAccount(data)
      if (data.license) {
        let cachedKey = data.key || ''
        if (cachedKey) {
          try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify({ license_id: data.license.id, key: cachedKey }))
          } catch {
            // Ignore storage errors
          }
        } else {
          try {
            const saved = localStorage.getItem(STORAGE_KEY)
            if (saved) {
              const parsed = JSON.parse(saved)
              if (parsed?.key && parsed.license_id === data.license.id) {
                cachedKey = parsed.key
              }
            }
          } catch {
            // Ignore storage errors
          }
        }
        setLicense(prev => ({
          license_id: data.license?.id || 'lic',
          key: cachedKey || (prev?.license_id === data.license?.id && prev?.key) || '',
          plan: data.license?.plan || 'trial',
          status: data.license?.status || 'active',
          period_end: data.license?.period_end ?? null,
          seats_allowed: data.license?.seats_allowed ?? 2,
          balance: data.balance,
          devices: data.devices || [],
          costs: data.costs || { 'produce.compose': 5, 'produce.flp': 3, 'mix.balance': 2 },
        }))
      } else {
        setLicense(null)
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : isTr ? 'Hesap yüklenemedi.' : 'Could not load account.'
      setErrorMsg(msg)
    } finally {
      setLoading(false)
    }
  }, [isTr])

  // Subscribe to Supabase auth state
  useEffect(() => {
    const sb = getSupabase()
    if (!sb) { return }

    sb.auth.getSession().then(({ data }) => {
      if (data.session) {
        setSession(data.session)
        loadAccount(data.session.access_token)
      }
    })

    const { data: authListener } = sb.auth.onAuthStateChange((_event, currentSession) => {
      setSession(currentSession)
      if (currentSession?.access_token) {
        loadAccount(currentSession.access_token)
      } else {
        setAccount(null)
        setLicense(null)
      }
    })

    return () => {
      authListener.subscription.unsubscribe()
    }
  }, [loadAccount])

  const handleGoogleSignIn = async () => {
    const sb = getSupabase()
    if (!sb) {
      setErrorMsg(
        isTr
          ? 'Supabase kimlik doğrulaması bu ortamda yapılandırılmamış.'
          : 'Supabase authentication is not configured in this environment.'
      )
      return
    }
    setLoading(true)
    setErrorMsg(null)
    const options: { redirectTo?: string } = {}
    if (typeof window !== 'undefined') {
      options.redirectTo = `${window.location.origin}/dashboard/fl-mcp`
    }
    const { error } = await sb.auth.signInWithOAuth({
      provider: 'google',
      options,
    })
    if (error) {
      setErrorMsg(error.message)
      setLoading(false)
    }
  }

  const handleSignOut = async () => {
    const sb = getSupabase()
    if (sb) {
      await sb.auth.signOut()
    }
    setSession(null)
    setAccount(null)
    setLicense(null)
    localStorage.removeItem(STORAGE_KEY)
  }

  const handleClaimTrial = async () => {
    if (!session?.access_token) {
      await handleGoogleSignIn()
      return
    }

    setLoading(true)
    setErrorMsg(null)
    setSuccessMsg(null)
    try {
      const res = await fetch(`${API_BASE_URL}/api/v1/flmcp/me/trial`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${session.access_token}`,
        },
      })
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}))
        throw new Error(
          errData.detail || (isTr ? 'Deneme sürümü başlatılamadı.' : 'Trial provisioning failed.')
        )
      }
      const data: AccountOverview & { key: string } = await res.json()
      const licId = data.license?.id || session.user.id
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ license_id: licId, key: data.key }))
      } catch {
        // Ignore storage errors
      }
      setShowKey(true)
      setSuccessMsg(
        isTr
          ? '30 günlük deneme sürümünüz ve 15 krediniz etkinleştirildi.'
          : 'Your 30-day trial and 15 credits are activated.'
      )
      setAccount(data)
      setLicense({
        license_id: licId,
        key: data.key,
        plan: data.license?.plan || 'trial',
        status: data.license?.status || 'active',
        period_end: data.license?.period_end ?? null,
        seats_allowed: data.license?.seats_allowed ?? 1,
        balance: data.balance ?? 15,
        devices: data.devices || [],
        costs: data.costs || { 'produce.compose': 5, 'produce.flp': 3, 'mix.balance': 2 },
      })
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : isTr ? 'Deneme sürümü alınamadı.' : 'Could not claim trial.'
      setErrorMsg(msg)
    } finally {
      setLoading(false)
    }
  }

  const executeRotateKey = async () => {
    if (!session?.access_token) { return }
    setRotateConfirmOpen(false)
    setLoading(true)
    setErrorMsg(null)
    try {
      const res = await fetch(`${API_BASE_URL}/api/v1/flmcp/me/key/rotate`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${session.access_token}`,
        },
      })
      if (!res.ok) {
        throw new Error(isTr ? 'Lisans anahtarı yenilenemedi.' : 'Failed to rotate license key.')
      }
      const data = await res.json()
      try {
        localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({ license_id: data.license?.id || license?.license_id, key: data.key })
        )
      } catch {
        // Ignore storage errors
      }
      setShowKey(true)
      setLicense(prev => (prev ? { ...prev, key: data.key } : null))
      setSuccessMsg(
        isTr ? 'Lisans anahtarı başarıyla yenilendi.' : 'License key regenerated successfully.'
      )
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : isTr ? 'Anahtar yenilenemedi.' : 'Could not rotate key.'
      setErrorMsg(msg)
    } finally {
      setLoading(false)
    }
  }

  const handleRevokeSeat = async (deviceId: string) => {
    if (!license) { return }
    setRevokingId(deviceId)
    setErrorMsg(null)
    try {
      if (session?.access_token) {
        const res = await fetch(`${API_BASE_URL}/api/v1/flmcp/me/devices/revoke`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${session.access_token}`,
          },
          body: JSON.stringify({ device_id: deviceId }),
        })
        if (!res.ok) {
          throw new Error(isTr ? 'Cihaz koltuğu kaldırılamadı.' : 'Device seat revocation failed.')
        }
      }
      setLicense(prev =>
        prev
          ? {
              ...prev,
              devices: prev.devices.filter(d => d.id !== deviceId && d.full_id !== deviceId),
            }
          : null
      )
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : isTr ? 'Cihaz kaldırılamadı.' : 'Could not revoke device.'
      setErrorMsg(msg)
    } finally {
      setRevokingId(null)
    }
  }

  const maskKey = (k: string) => {
    if (showKey) { return k }
    const parts = k.split('-')
    if (parts.length < 5) { return 'FLMCP-•••••-•••••-•••••-•••••' }
    return `${parts[0]}-•••••-•••••-•••••-${parts[4]}`
  }

  const formatPeriodEnd = (ts: number | null) => {
    if (!ts) { return isTr ? 'Aktif abonelik' : 'Active subscription' }
    return new Date(ts * 1000).toLocaleDateString(isTr ? 'tr-TR' : 'en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    })
  }

  return (
    <MainLayout
      title={D.title}
      description={D.subtitle}
      noIndex
    >
      <WorldPage
        world="fl-mcp"
        title={D.title}
        lead={D.subtitle}
        planet={false}
      >
        {!session && !license ? (
          <section className={world.section} aria-labelledby="flmcp-auth-heading">
            <div className={world.sectionHead}>
              <h2 id="flmcp-auth-heading">{D.authTitle}</h2>
              <p>
                {D.authDescription}
              </p>
            </div>
            <div className={world.sectionBody}>
              <div className={styles.vaultBox}>
                {errorMsg && (
                  <p className={world.error} style={{ marginTop: 0, marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <AlertCircle size={16} />
                    <span>{errorMsg}</span>
                  </p>
                )}

                <div>
                  <button
                    type="button"
                    className={world.primary}
                    disabled={loading || !SUPABASE_CONFIGURED}
                    onClick={handleGoogleSignIn}
                    style={{ gap: '10px' }}
                  >
                    {loading ? <RefreshCw size={17} /> : <LogIn size={17} />}
                    <span>{isTr ? 'Google ile Giriş Yap' : 'Sign in with Google'}</span>
                  </button>
                  {!SUPABASE_CONFIGURED && (
                    <p className={world.error}>
                      {isTr
                        ? 'Supabase kimlik doğrulama ortam değişkenleri ayarlanmamış.'
                        : 'Supabase authentication environment variables are not set.'}
                    </p>
                  )}
                </div>

              </div>
            </div>
          </section>
        ) : (
          <>
            {/* User Session Bar */}
            <div className={styles.sessionBar}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <span className={styles.statusDot} />
                <span style={{ fontSize: '0.92rem', color: 'var(--ink)' }}>
                  {isTr ? 'Aktif oturum:' : 'Signed in as'}{' '}
                  <strong>{session?.user?.email || account?.email || (isTr ? 'Doğrulanmış Prodüktör' : 'Authenticated Producer')}</strong>
                </span>
              </div>
              <button
                type="button"
                className={world.link}
                onClick={handleSignOut}
                style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
              >
                <LogOut size={14} />
                <span>{isTr ? 'Çıkış Yap' : 'Sign Out'}</span>
              </button>
            </div>

            {errorMsg && (
              <p className={world.error} style={{ marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <AlertCircle size={16} />
                <span>{errorMsg}</span>
              </p>
            )}

            {successMsg && (
              <p className={world.note} style={{ marginTop: 0, marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Check size={16} />
                <span>{successMsg}</span>
              </p>
            )}

            {/* Trial Offer banner if signed in but no license yet */}
            {!license && account && !account.trial_used && (
              <section className={world.section} aria-labelledby="flmcp-claim-heading">
                <div className={world.sectionHead}>
                  <h2 id="flmcp-claim-heading">
                    {D.claimTrialButton}
                  </h2>
                  <p>
                    {D.trialPrompt}
                  </p>
                </div>
                <div className={world.sectionBody}>
                  <button
                    type="button"
                    className={world.primary}
                    onClick={handleClaimTrial}
                    disabled={loading}
                    style={{ gap: '8px' }}
                  >
                    <Sparkles size={16} />
                    <span>{D.claimTrialButton}</span>
                  </button>
                </div>
              </section>
            )}

            {license && (
              <>
                {/* Section 1: License Vault */}
                <section className={world.section} aria-labelledby="flmcp-vault-heading">
                  <div className={world.sectionHead}>
                    <h2 id="flmcp-vault-heading">{D.vaultTitle}</h2>
                    <p>
                      {D.planLabel}:{' '}
                      <strong style={{ color: 'var(--accent)' }}>{license.plan}</strong> ·{' '}
                      {D.statusLabel}: {license.status}
                    </p>
                  </div>
                  <div className={world.sectionBody}>
                    <div className={styles.vaultBox}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                        <span style={{ fontFamily: 'var(--font-family-mono)', fontSize: '0.82rem', color: 'var(--muted)' }}>
                          {D.licenseKeyLabel}
                        </span>
                        <span style={{ fontFamily: 'var(--font-family-mono)', fontSize: '0.82rem', color: 'var(--muted)' }}>
                          {D.periodEndLabel}: {formatPeriodEnd(license.period_end)}
                        </span>
                      </div>

                      <div className={styles.keyDisplayRow}>
                        <div className={styles.keyBox}>{maskKey(license.key)}</div>
                        {license.key && (
                          <>
                            <button
                              type="button"
                              className={world.primary}
                              onClick={() => setShowKey(!showKey)}
                              title={showKey ? D.hideKey : D.showKey}
                              style={{ gap: '8px' }}
                            >
                              {showKey ? <EyeOff size={16} /> : <Eye size={16} />}
                              <span>{showKey ? D.hideKey : D.showKey}</span>
                            </button>
                            <button
                              type="button"
                              className={world.primary}
                              onClick={() => void copyToClipboard(license.key, false)}
                              title={D.copyKey}
                              style={{ gap: '8px' }}
                            >
                              {copied ? <Check size={16} /> : <Copy size={16} />}
                              <span>{copied ? D.copied : D.copyKey}</span>
                            </button>
                          </>
                        )}
                        {session && (
                          <button
                            type="button"
                            className={world.link}
                            onClick={() => setRotateConfirmOpen(true)}
                            disabled={loading}
                            style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                          >
                            <RefreshCw size={14} />
                            <span>{isTr ? 'Anahtarı Yenile' : 'Rotate Key'}</span>
                          </button>
                        )}
                      </div>
                      {!license.key && <p style={{ margin: '10px 0 0', fontSize: '0.95rem', color: 'var(--muted)' }}>{D.keyElsewhere}</p>}

                      <div style={{ marginTop: '14px', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.88rem', color: 'var(--muted)' }}>
                        <ShieldCheck size={16} color="var(--accent)" />
                        <span>
                          {D.devicesCount}:{' '}
                          {license.devices.length} / {license.seats_allowed}
                        </span>
                      </div>
                    </div>
                  </div>
                </section>

                {/* Section 2: Credit Balance & Cost Breakdown */}
                <section className={world.section} aria-labelledby="flmcp-credits-heading">
                  <div className={world.sectionHead}>
                    <h2 id="flmcp-credits-heading">{D.creditsTitle}</h2>
                    <p>
                      {isTr
                        ? 'Her kapsamlı üretim işlemi kredileri atomik olarak düşer. FL Studio üzerinde hata oluşursa kredi iade edilir.'
                        : 'Each complex AI generation settles credits atomically. No deduction occurs if an FL Studio operation fails.'}
                    </p>
                  </div>
                  <div className={world.sectionBody}>
                    <div className={styles.creditCard}>
                      <div className={styles.creditValueBox}>
                        <span className={styles.creditNumber}>{license.balance}</span>
                        <span className={styles.creditLabel}>{D.creditsAvailable}</span>
                      </div>

                      <div className={styles.creditMeter}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px', fontSize: '0.88rem', color: 'var(--body)' }}>
                          <span>{isTr ? 'Kredi Kapasitesi' : 'Credit Capacity'}</span>
                          <span>{license.balance} {isTr ? 'Kredi' : 'Credits'}</span>
                        </div>
                        <div className={styles.meterTrack}>
                          <div
                            className={styles.meterFill}
                            style={{ width: `${Math.min(100, Math.max(5, (license.balance / 300) * 100))}%` }}
                          />
                        </div>
                        <div className={world.actions} style={{ marginTop: '16px' }}>
                          <span style={{ fontSize: '0.84rem', color: 'var(--soft)' }}>
                            {isTr
                              ? 'FL-MCP ve Studio tamamen ücretsiz ve MIT açık kaynaklıdır; ticari ödeme bulunmaz.'
                              : 'FL-MCP and Studio are 100% free and MIT-licensed with no commercial paywalls.'}
                          </span>
                          <a href={SPONSORS_URL} target="_blank" rel="noopener noreferrer" className={world.link}>
                            {isTr ? 'GitHub Sponsors ile Sponsor Ol' : 'Sponsor Development on GitHub'}
                          </a>
                        </div>
                      </div>
                    </div>

                    <dl className={world.margins}>
                      <div>
                        <dt>produce.compose</dt>
                        <dd>{D.costCompose}</dd>
                      </div>
                      <div>
                        <dt>produce.flp</dt>
                        <dd>{D.costFlp}</dd>
                      </div>
                      <div>
                        <dt>mix.balance</dt>
                        <dd>{D.costBalance}</dd>
                      </div>
                      <div>
                        <dt>transport & metering</dt>
                        <dd>{D.costTransport}</dd>
                      </div>
                    </dl>
                  </div>
                </section>

                {/* Section 3: Device Seats Management */}
                <section className={world.section} aria-labelledby="flmcp-devices-heading">
                  <div className={world.sectionHead}>
                    <h2 id="flmcp-devices-heading">{D.devicesTitle}</h2>
                    <p>
                      {isTr
                        ? `${license.seats_allowed} koltuktan ${license.devices.length} tanesi kullanımda. Claude Desktop veya Claude Code ile bağlanın.`
                        : `${license.devices.length} of ${license.seats_allowed} seats used. Connect machines via Claude Desktop or Claude Code.`}
                    </p>
                  </div>
                  <div className={world.sectionBody}>
                    {license.devices.length === 0 ? (
                      <div style={{ padding: '24px', background: 'color-mix(in srgb, #050407 60%, transparent)', border: '1px solid var(--line)', borderRadius: '2px', color: 'var(--muted)' }}>
                        <p style={{ margin: 0, fontSize: '0.94rem' }}>
                          {D.noDevices}
                        </p>
                      </div>
                    ) : (
                      <div className={styles.deviceList}>
                        {license.devices.map(device => {
                          const idToRevoke = device.id || device.full_id || ''
                          const isRevoking = revokingId === idToRevoke
                          return (
                            <div key={idToRevoke} className={styles.deviceItem}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                                <Laptop size={20} color="var(--accent)" />
                                <div>
                                  <strong style={{ display: 'block', color: 'var(--ink)', fontSize: '0.95rem' }}>{device.name}</strong>
                                  <span style={{ fontFamily: 'var(--font-family-mono)', fontSize: '0.78rem', color: 'var(--muted)' }}>
                                    ID: {device.id} · {D.deviceLastSeen}:{' '}
                                    {new Date(device.last_seen * 1000).toLocaleTimeString(isTr ? 'tr-TR' : 'en-US')}
                                  </span>
                                </div>
                              </div>
                              <button
                                type="button"
                                className={world.link}
                                onClick={() => handleRevokeSeat(idToRevoke)}
                                disabled={isRevoking}
                                style={{ color: 'var(--warn)', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                              >
                                <Trash2 size={14} />
                                <span>{isRevoking ? (isTr ? 'Kaldırılıyor...' : 'Revoking...') : D.revokeSeat}</span>
                              </button>
                            </div>
                          )
                        })}
                      </div>
                    )}
                  </div>
                </section>

                {/* Section 4: Use the key */}
                <section className={world.section} aria-labelledby="flmcp-setup-heading">
                  <div className={world.sectionHead}>
                    <h2 id="flmcp-setup-heading">{D.setupTitle}</h2>
                  </div>
                  <div className={world.sectionBody}>
                    <p>{D.setupText}</p>
                    <CommandBlock lines={['fl-mcp login']} label={D.setupTitle} copy={P.setup.copy} copied={P.setup.copied} />
                    <p>
                      <Link className={world.link} href="/fl-mcp#setup">{D.setupLink}</Link>
                    </p>
                  </div>
                </section>
              </>
            )}

            <Modal
              open={rotateConfirmOpen}
              onClose={() => setRotateConfirmOpen(false)}
              title={isTr ? 'Lisans Anahtarını Yenile' : 'Rotate License Key'}
              subtitle={
                isTr
                  ? 'Yeni anahtar üretildiğinde mevcut anahtarınız ve bağlı istemci yapılandırmaları hemen geçersiz kalır.'
                  : 'Generating a new key immediately invalidates your current key across connected clients.'
              }
              closeLabel={isTr ? 'Kapat' : 'Close'}
              size="sm"
              footer={
                <>
                  <button type="button" className={world.link} onClick={() => setRotateConfirmOpen(false)}>
                    {isTr ? 'Vazgeç' : 'Cancel'}
                  </button>
                  <button type="button" className={world.primary} onClick={() => void executeRotateKey()} disabled={loading}>
                    {isTr ? 'Anahtarı Yenile' : 'Confirm Rotate'}
                  </button>
                </>
              }
            >
              <p style={{ margin: 0, fontSize: '0.92rem', lineHeight: 1.55, color: 'var(--body)' }}>
                {isTr
                  ? 'Devam ederseniz yeni anahtar tarayıcı oturumunuzda görünecektir; yerel MCP ayarlarınızdaki FL_MCP_LICENSE değerini güncellemeyi unutmayın.'
                  : 'Your new key will appear immediately in your vault. Remember to update FL_MCP_LICENSE in your local MCP client config.'}
              </p>
            </Modal>
          </>
        )}
      </WorldPage>
    </MainLayout>
  )
}

export default FlMcpDashboardPage
