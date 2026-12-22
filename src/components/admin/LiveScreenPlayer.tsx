import { useEffect, useRef, useState } from 'react'
import './LiveScreenPlayer.css'

interface MediaMTXReaderOptions {
  url: string
  user?: string
  pass?: string
  token?: string
  onError: (error: string) => void
  onTrack: (event: RTCTrackEvent) => void
}

declare global {
  interface Window {
    MediaMTXWebRTCReader?: new (
      options: MediaMTXReaderOptions
    ) => {
      close(): void
    }
  }
}

interface LiveScreenPlayerProps {
  employeeName: string
  whepUrl: string
  accessToken?: string
  username?: string
  password?: string
  onClose: () => void
}

export default function LiveScreenPlayer({
  employeeName,
  whepUrl,
  accessToken,
  username,
  password,
  onClose
}: LiveScreenPlayerProps) {

  const videoRef = useRef<HTMLVideoElement>(null)

  const containerRef = useRef<HTMLDivElement>(null)

  const [status, setStatus] = useState('Connecting')

  const [error, setError] = useState('')

  const [resolution, setResolution] = useState('')

  useEffect(() => {

    const Reader = window.MediaMTXWebRTCReader

    const video = videoRef.current

    if (!Reader || !video) {
      setStatus('Unavailable')
      setError('WebRTC reader could not be loaded.')
      return
    }

    let disposed = false

    setStatus('Connecting')
    setError('')
    setResolution('')

    const reader = new Reader({

      url: whepUrl,

      token: accessToken,

      user: username,

      pass: password,

      onError: (message) => {

        if (disposed) return

        video.pause()
        video.srcObject = null
        setStatus('Disconnected')

        setError(message)
      },

      onTrack: (event) => {

        if (disposed) return

        if (event.track.kind !== 'video') return

        video.srcObject = new MediaStream([
          event.track
        ])

        video.play().catch(() => {

          if (!disposed) {
            setError('Video playback requires interaction.')
          }

        })
      }
    })

    return () => {

      disposed = true

      reader.close()

      video.pause()

      video.srcObject = null
    }

  }, [
    whepUrl,
    accessToken,
    username,
    password
  ])

  const handlePlaying = () => {

    setStatus('Live')

    setError('')

    const video = videoRef.current

    if (video) {

      setResolution(
        `${video.videoWidth} × ${video.videoHeight}`
      )
    }
  }

  const handleFullscreen = async () => {

    try {

      if (document.fullscreenElement) {

        await document.exitFullscreen()

      } else {

        await containerRef.current?.requestFullscreen()
      }

    } catch {

      setError('Fullscreen mode is unavailable.')
    }
  }

  return (

    <div
      className="live-screen-overlay"
      role="dialog"
      aria-modal="true"
      aria-label={`${employeeName} live screen`}
    >

      <div
        className="live-screen-container"
        ref={containerRef}
      >

        <header className="live-screen-header">

          <div>

            <h2>{employeeName}</h2>

            <span className="live-screen-subtitle">
              Live screen
            </span>

          </div>

          <div className="live-screen-header-actions">

            <span
              className={
                status === 'Live'
                  ? 'live-screen-status active'
                  : 'live-screen-status'
              }
            >
              {status}
            </span>

            <button onClick={handleFullscreen}>
              Fullscreen
            </button>

            <button
              className="live-screen-close"
              onClick={onClose}
            >
              End viewing
            </button>

          </div>

        </header>

        <div className="live-screen-video-area">

          <video
            ref={videoRef}
            autoPlay
            muted
            playsInline
            controls
            onPlaying={handlePlaying}
            onWaiting={() => setStatus('Buffering')}
          />

          {error && (

            <div className="live-screen-message">
              {error}
            </div>

          )}

        </div>

        <footer className="live-screen-footer">

          <span>WebRTC</span>

          <span>
            {resolution || 'Waiting for video'}
          </span>

          <span>Audio disabled</span>

        </footer>

      </div>

    </div>
  )
}