import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState, type CSSProperties, type FormEvent, type RefObject } from 'react'
import { formatInvitationLocalDate, invitationLocalDateToEpoch, submitGuestMessage, submitRsvp, type GuestInteractions, type PublicInvitation } from './invitationsApi'
import './birthdayOpening.css'

const countdownNumber = new Intl.NumberFormat('ar-EG', { minimumIntegerDigits: 2, useGrouping: false })
const cinematicCountdownNumber = new Intl.NumberFormat('en-US', { minimumIntegerDigits: 2, useGrouping: false })

export interface InvitationTemplateProps {
  item: PublicInvitation
  slug: string
  guests: GuestInteractions | undefined
  guestLoadError?: string
  retryGuestInteractions?: () => void
  previewMode?: boolean
}

export function BirthdayExecutiveTemplate({ item, slug, guests, guestLoadError, retryGuestInteractions, previewMode = false }: InvitationTemplateProps) {
  const pageRef = useRef<HTMLElement>(null)
  const musicAudioRef = useRef<HTMLAudioElement>(null)
  const [activeScene, setActiveScene] = useState(0)
  const [musicPlaying, setMusicPlaying] = useState(false)
  const [memoriesOpen, setMemoriesOpen] = useState(false)
  const [memoryPage, setMemoryPage] = useState(0)
  const [selectedMemory, setSelectedMemory] = useState<(typeof gallery)[number] | null>(null)
  const memoryTouchStart = useRef<number | null>(null)
  const birthdayName = typeof item.customizations?.birthdayName === 'string' ? item.customizations.birthdayName.trim() : ''
  const birthdayAge = typeof item.customizations?.birthdayAge === 'string' ? item.customizations.birthdayAge.trim() : ''
  const childPhoto = item.media.find((media) => media.mediaType === 'Image')
  const enabledKeys = new Set(item.features.filter((feature) => feature.isEnabled).map((feature) => feature.key))
  const birthdayMusicUrl = guests?.musicEnabled && guests.musicUrl
    ? guests.musicUrl
    : enabledKeys.has('music') ? item.media.find((media) => media.mediaType === 'Audio')?.url : undefined
  const gallery = enabledKeys.has('gallery') ? item.media.filter((media) => media.mediaType === 'Image') : []
  const postEventMessage = typeof item.customizations?.countdown === 'string' ? item.customizations.countdown.trim() : ''
  const missionDate = item.weddingDateTimeLocal
    ? formatInvitationLocalDate(item.weddingDateTimeLocal, item.timeZoneId, { day: 'numeric', month: 'long', year: 'numeric' })
    : null
  const missionTime = item.weddingDateTimeLocal
    ? formatInvitationLocalDate(item.weddingDateTimeLocal, item.timeZoneId, { hour: 'numeric', minute: '2-digit' })
    : null
  useEffect(() => {
    if (!selectedMemory) return
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === 'Escape') setSelectedMemory(null) }
    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [selectedMemory])
  useEffect(() => {
    const audio = musicAudioRef.current
    if (!birthdayMusicUrl || !audio) return
    audio.muted = false
    void audio.play().then(() => setMusicPlaying(true)).catch(() => setMusicPlaying(false))
  }, [birthdayMusicUrl])
  useEffect(() => {
    const page = pageRef.current
    const audio = musicAudioRef.current
    if (!page || !birthdayMusicUrl || !audio) return
    const startFromFirstInteraction = (event: Event) => {
      if ((event.target as HTMLElement | null)?.closest('.birthday-music-toggle')) return
      if (!audio.paused) return
      audio.muted = false
      void audio.play().then(() => setMusicPlaying(true)).catch(() => setMusicPlaying(false))
    }
    page.addEventListener('pointerdown', startFromFirstInteraction)
    page.addEventListener('keydown', startFromFirstInteraction)
    return () => {
      page.removeEventListener('pointerdown', startFromFirstInteraction)
      page.removeEventListener('keydown', startFromFirstInteraction)
    }
  }, [birthdayMusicUrl])
  useEffect(() => {
    if (activeScene !== 5) return
    setMemoriesOpen(false)
    setMemoryPage(0)
    setSelectedMemory(null)
  }, [activeScene])
  useEffect(() => {
    const page = pageRef.current
    if (!page) return
    const targets = page.querySelectorAll<HTMLElement>('[data-birthday-reveal]')
    if (!('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      targets.forEach((target) => target.classList.add('is-visible'))
      return
    }
    page.classList.add('has-birthday-reveal')
    const observer = new IntersectionObserver((entries) => entries.forEach((entry) => {
      if (entry.isIntersecting) { entry.target.classList.add('is-visible'); observer.unobserve(entry.target) }
    }), { threshold: 0.18 })
    targets.forEach((target) => observer.observe(target))
    return () => { observer.disconnect(); page.classList.remove('has-birthday-reveal') }
  }, [])

  useEffect(() => {
    const story = pageRef.current?.querySelector<HTMLElement>('.birthday-story')
    if (!story) return
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
    const mobileViewport = window.matchMedia('(max-width: 640px)')
    const root = document.documentElement
    const previousSnapType = root.style.scrollSnapType
    const syncScrollSnap = () => { root.style.scrollSnapType = mobileViewport.matches ? 'y mandatory' : previousSnapType }
    syncScrollSnap()
    let frame = 0
    const updateStory = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        const start = story.getBoundingClientRect().top + window.scrollY
        const scrollStops = story.querySelectorAll<HTMLElement>('.birthday-story__scroll-stop')
        let selectedScene: number
        if (mobileViewport.matches && scrollStops.length === 8) {
          // Snap points define the mobile scene positions. Read their actual document
          // coordinates so browser viewport chrome and scroll snapping cannot desync them.
          selectedScene = Array.from(scrollStops).reduce((closest, stop, index) => {
            const distance = Math.abs(stop.getBoundingClientRect().top)
            return distance < closest.distance ? { index, distance } : closest
          }, { index: 0, distance: Number.POSITIVE_INFINITY }).index
        } else {
          const sceneDistance = Math.max(1, (story.offsetHeight - window.innerHeight) / 7)
          const progress = Math.max(0, Math.min(7, (window.scrollY - start) / sceneDistance))
          selectedScene = Math.round(progress)
        }
        setActiveScene((current) => current === selectedScene ? current : selectedScene)
      })
    }
    const onResize = () => { syncScrollSnap(); updateStory() }
    updateStory()
    window.addEventListener('scroll', updateStory, { passive: true })
    window.addEventListener('resize', onResize)
    reducedMotion.addEventListener('change', updateStory)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', updateStory)
      window.removeEventListener('resize', onResize)
      root.style.scrollSnapType = previousSnapType
      reducedMotion.removeEventListener('change', updateStory)
    }
  }, [])

  function continueStory() {
    if (birthdayMusicUrl && musicAudioRef.current) {
      void musicAudioRef.current.play().then(() => setMusicPlaying(true)).catch(() => setMusicPlaying(false))
    }
    const story = pageRef.current?.querySelector<HTMLElement>('.birthday-story')
    const scrollStops = story?.querySelectorAll<HTMLElement>('.birthday-story__scroll-stop')
    const stopDistance = scrollStops && scrollStops.length > 1 ? scrollStops[1].offsetTop - scrollStops[0].offsetTop : 0
    const sceneDistance = story ? Math.max(1, stopDistance || (story.offsetHeight - window.innerHeight) / 7) : window.innerHeight
    window.scrollTo({
      top: window.scrollY + sceneDistance,
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
    })
  }

  function continueToCountdown() {
    const story = pageRef.current?.querySelector<HTMLElement>('.birthday-story')
    if (!story) return
    const scrollStops = story.querySelectorAll<HTMLElement>('.birthday-story__scroll-stop')
    const stopDistance = scrollStops.length > 1 ? scrollStops[1].offsetTop - scrollStops[0].offsetTop : 0
    const sceneDistance = Math.max(1, stopDistance || (story.offsetHeight - window.innerHeight) / 7)
    window.scrollTo({ top: story.getBoundingClientRect().top + window.scrollY + sceneDistance * 4, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  }

  function toggleBirthdayMusic() {
    const audio = musicAudioRef.current
    if (!audio) return
    if (audio.paused) {
      void audio.play().then(() => setMusicPlaying(true)).catch(() => setMusicPlaying(false))
    } else {
      audio.pause()
      setMusicPlaying(false)
    }
  }

  return <main className="birthday-opening" dir="rtl" aria-label="رحلة دعوة عيد الميلاد" ref={pageRef}>
    {birthdayMusicUrl && <>
      <audio aria-hidden="true" autoPlay loop onPause={() => setMusicPlaying(false)} onPlay={() => setMusicPlaying(true)} preload="auto" ref={musicAudioRef} src={birthdayMusicUrl} tabIndex={-1} />
      <button aria-pressed={musicPlaying} className="birthday-music-toggle" onClick={toggleBirthdayMusic} type="button">{musicPlaying ? 'إيقاف الموسيقى' : 'تشغيل الموسيقى'} <span aria-hidden="true">{musicPlaying ? 'Ⅱ' : '♫'}</span></button>
    </>}
    <div className="birthday-story">
    <div className="birthday-story__stage" aria-label="مشاهد الرحلة">
    <section className={`birthday-scene birthday-scene--city${activeScene === 0 ? ' is-active' : ''}`} aria-labelledby="birthday-opening-title" aria-hidden={activeScene !== 0} inert={activeScene !== 0}>
      <img className="birthday-scene__image" src="/assets/birthday/city.jpg" alt="مقر Baby Corp وسط المدينة" fetchPriority="high" />
      <div className="birthday-scene__shade" />
      <div className="birthday-scene__copy birthday-scene__copy--intro">
        <p className="birthday-scene__eyebrow">Baby Corp · دعوة خاصة</p>
        <h1 id="birthday-opening-title">استعدوا<br />لرحلة استثنائية</h1>
        <p>رحلتنا تبدأ من قلب المدينة…</p>
        <button className="birthday-scene__continue" onClick={continueStory} type="button">ابدأوا الرحلة <span aria-hidden="true">↓</span></button>
      </div>
      <span className="birthday-scene__number" aria-hidden="true">01 / 08</span>
    </section>
    <section className={`birthday-scene birthday-scene--building${activeScene === 1 ? ' is-active' : ''}`} aria-labelledby="birthday-building-title" aria-hidden={activeScene !== 1} inert={activeScene !== 1}>
      <img className="birthday-scene__image" src="/assets/birthday/building.jpg" alt="المدخل الكبير لمقر Baby Corp" loading="lazy" />
      <div className="birthday-scene__shade" />
      <div className="birthday-scene__copy birthday-scene__copy--building" data-birthday-reveal>
        <p className="birthday-scene__eyebrow">Baby Corp Headquarters</p>
        <h2 id="birthday-building-title">وصلنا إلى المقر</h2>
        <p>الأبواب مفتوحة للاحتفال بيوم مديرنا الصغير.</p>
      </div>
      <span className="birthday-scene__number" aria-hidden="true">02 / 08</span>
    </section>
    <section className={`birthday-scene birthday-scene--office${activeScene === 2 ? ' is-active' : ''}`} aria-labelledby="birthday-office-title" aria-hidden={activeScene !== 2} inert={activeScene !== 2}>
      <img className="birthday-scene__image" src="/assets/birthday/office.jpg" alt="المكتب التنفيذي في Baby Corp" loading="lazy" />
      <div className="birthday-scene__shade birthday-scene__shade--office" />
      <div className="birthday-scene__copy birthday-scene__copy--office" data-birthday-reveal>
        <p className="birthday-scene__eyebrow">المكتب التنفيذي · المقعد محجوز لصاحب اليوم</p>
        <h2 id="birthday-office-title">اجتماعنا الأهم يبدأ الآن</h2>
        <article className="birthday-profile" aria-label="بيانات صاحب عيد الميلاد">
          {childPhoto ? <img className="birthday-profile__photo" src={childPhoto.url} alt={`صورة ${birthdayName || 'صاحب عيد الميلاد'}`} /> : <div className="birthday-profile__photo birthday-profile__photo--empty" aria-label="ستظهر هنا الصورة الحقيقية التي يضيفها صاحب الدعوة">الصورة الشخصية</div>}
          <div><p className="birthday-profile__label">صاحب المنصب الجديد</p><h3>{birthdayName || 'اسم صاحب عيد الميلاد'}</h3><p className="birthday-profile__age">{birthdayAge ? `يتم ${birthdayAge} عامًا` : 'العمر يظهر هنا'}</p></div>
        </article>
      </div>
      <div className="little-boss__sequence" aria-hidden="true">
        <img className="little-boss__chair" src="/assets/birthday/little-boss-chair.jpg" alt="" />
        <div className="little-boss__art">
        <img className="little-boss__frame-art" src="/assets/birthday/little-boss-frame.png" alt="" />
        {childPhoto && <img className="little-boss__portrait" src={childPhoto.url} alt={`صورة ${birthdayName || 'صاحب عيد الميلاد'}`} />}
        <img className="little-boss__screen-art" src="/assets/birthday/little-boss-screen.jpg" alt="" />
        <div className="little-boss__announcement" dir="ltr">
          <p>THE BOSS IS TURNING {birthdayAge || '…'}!</p>
          <h2 id="little-boss-title" dir="auto">{birthdayName || 'اسم صاحب عيد الميلاد'}</h2>
          <span>CEO OF FUN</span>
        </div>
        </div>
      </div>
      <span className="birthday-scene__number" aria-hidden="true">03 / 08</span>
    </section>
    <section className={`birthday-scene birthday-scene--mission${activeScene === 3 ? ' is-active' : ''}`} aria-labelledby="birthday-mission-title" aria-hidden={activeScene !== 3} inert={activeScene !== 3}>
      <div className="mission-sequence">
        <img className="mission-sequence__folder" src="/assets/birthday/mission-secret-folder.jpg" alt="" aria-hidden="true" loading="lazy" />
        <img className="mission-sequence__envelope" src="/assets/birthday/mission-opening-envelope.jpg" alt="" aria-hidden="true" loading="lazy" />
        <div className="mission-details-art">
          <img className="mission-details-art__image" src="/assets/birthday/mission-details.jpg" alt="" aria-hidden="true" loading="lazy" />
          <div className="mission-details-art__values" dir="rtl">
            {missionDate && <p className="mission-details-art__date">{missionDate}</p>}
            {missionTime && <p className="mission-details-art__time">{missionTime}</p>}
            {(item.venueName || item.venueAddress) && <p className="mission-details-art__place">{item.venueName}{item.venueName && item.venueAddress ? '، ' : ''}{item.venueAddress}</p>}
          </div>
          <div className="mission-details-art__actions">
            <h2 id="birthday-mission-title">مهمة عيد الميلاد</h2>
            <button className="mission-accept" onClick={continueToCountdown} type="button">ACCEPT THE MISSION</button>
          </div>
        </div>
      </div>
      <span className="birthday-scene__number" aria-hidden="true">04 / 08</span>
    </section>
    <section className={`birthday-scene birthday-scene--countdown${activeScene === 4 ? ' is-active' : ''}`} aria-labelledby="birthday-celebration-title" aria-hidden={activeScene !== 4} inert={activeScene !== 4}>
      <div className="celebration-reveal">
        <img className="celebration-reveal__world" src="/assets/birthday/birthday-celebration.jpg" alt="" aria-hidden="true" loading="lazy" />
        <div className="celebration-reveal__text-mask" aria-hidden="true" />
        <div className="celebration-reveal__particles" aria-hidden="true"><i /><i /><i /><i /><i /></div>
        <div className="celebration-reveal__copy" dir="ltr">
          <p>THE PARTY IS COMING!</p>
          <h2 id="birthday-celebration-title" dir="auto">{birthdayName || 'OUR LITTLE BOSS'}</h2>
          <strong>OUR LITTLE BOSS IS TURNING {birthdayAge || '…'}!</strong>
          <span>Get ready for an unforgettable celebration!</span>
        </div>
      </div>
      <div className="countdown-display">
        <img className="countdown-display__screen" src="/assets/birthday/birthday-countdown.jpg" alt="" aria-hidden="true" loading={activeScene === 4 ? 'eager' : 'lazy'} fetchPriority={activeScene === 4 ? 'high' : undefined} />
        {enabledKeys.has('countdown')
          ? <InvitationCountdown dateTime={item.weddingDateTimeLocal} timeZone={item.timeZoneId} postEventMessage={postEventMessage} eventKind="birthday" cinematic />
          : <div className="countdown-display__placeholder-cover" aria-hidden="true"><i /><i /><i /><i /></div>}
      </div>
      <span className="birthday-scene__number" aria-hidden="true">05 / 08</span>
    </section>
    <section className={`birthday-scene birthday-scene--memories${activeScene === 5 ? ' is-active' : ''}${memoriesOpen ? ' is-album-open' : ''}`} aria-labelledby="birthday-memories-title" aria-hidden={activeScene !== 5} inert={activeScene !== 5}>
      <img className="birthday-scene__image memories-scene__wall" src="/assets/birthday/boss-memories-wall.jpg" alt="" aria-hidden="true" loading={activeScene === 5 ? 'eager' : 'lazy'} />
      <div className="memories-scene__shade" />
      <div className={`memories-book${memoriesOpen ? ' is-open' : ''}`} onTouchStart={(event) => { memoryTouchStart.current = event.touches[0]?.clientX ?? null }} onTouchEnd={(event) => {
        if (memoryTouchStart.current === null || !memoriesOpen) return
        const delta = (event.changedTouches[0]?.clientX ?? memoryTouchStart.current) - memoryTouchStart.current
        if (Math.abs(delta) > 45) setMemoryPage((current) => Math.max(0, Math.min(Math.floor(Math.max(0, gallery.length - 1) / 4) * 4, current + (delta < 0 ? 4 : -4))))
        memoryTouchStart.current = null
      }}>
        <div className="memories-book__back-cover" aria-hidden="true" />
        <div className="memories-book__pages" aria-hidden="true"><i className="memories-book__page memories-book__page--left" /><i className="memories-book__page memories-book__page--right" /><i className="memories-book__page-layer memories-book__page-layer--one" /><i className="memories-book__page-layer memories-book__page-layer--two" /></div>
        <img className="memories-book__open-art" src="/assets/birthday/boss-memories-album.jpg" alt="" aria-hidden="true" />
        <div className="memories-book__sample-covers" aria-hidden="true"><i /><i /><i /><i /></div>
        <div className={`memories-book__photos${memoriesOpen ? ' is-open' : ''}`} key={memoryPage} aria-live="polite">
          {gallery.length ? gallery.slice(memoryPage, memoryPage + 4).map((photo, index) => <button className={`memories-book__photo memories-book__photo--${index + 1}`} key={photo.mediaId} onClick={() => setSelectedMemory(photo)} type="button" aria-label={`عرض صورة ${index + 1 + memoryPage}`}>
            <img src={photo.url} alt={`ذكرى من عيد ميلاد ${birthdayName || 'صاحب اليوم'}`} loading="lazy" />
          </button>) : <p className="memories-book__empty">THE BOSS'S STORY IS WAITING...</p>}
        </div>
        <button className="memories-book__cover" type="button" aria-label={memoriesOpen ? 'الألبوم مفتوح' : 'افتح ألبوم الذكريات'} aria-expanded={memoriesOpen} onClick={() => setMemoriesOpen(true)}>
          <img src="/assets/birthday/boss-memories-cover.jpg" alt="" draggable="false" />
        </button>
      </div>
      <h2 id="birthday-memories-title" className="memories-scene__title">THE BOSS'S MEMORIES</h2>
      {!memoriesOpen && <button className="memories-open-prompt" onClick={() => setMemoriesOpen(true)} type="button">OPEN THE ALBUM</button>}
      {memoriesOpen && gallery.length > 4 && <div className="memories-navigation"><button type="button" onClick={() => setMemoryPage((current) => Math.max(0, current - 4))} disabled={memoryPage === 0} aria-label="الصور السابقة">← PREVIOUS</button><span>{Math.floor(memoryPage / 4) + 1} / {Math.ceil(gallery.length / 4)}</span><button type="button" onClick={() => setMemoryPage((current) => Math.min(gallery.length - 1, current + 4))} disabled={memoryPage + 4 >= gallery.length} aria-label="الصور التالية">NEXT →</button></div>}
      {selectedMemory && <div className="memories-lightbox" role="dialog" aria-modal="true" aria-label="صورة مكبرة" onClick={() => setSelectedMemory(null)}>
        <button className="memories-lightbox__close" type="button" onClick={() => setSelectedMemory(null)} aria-label="إغلاق">×</button>
        <div className="memories-lightbox__frame" onClick={(event) => event.stopPropagation()}>
          <img className="memories-lightbox__frame-art" src="/assets/birthday/boss-memories-frame.png" alt="" />
          <img className="memories-lightbox__photo" src={selectedMemory.url} alt={`صورة من ذكريات ${birthdayName || 'صاحب اليوم'}`} />
        </div>
      </div>}
      <span className="birthday-scene__number" aria-hidden="true">06 / 08</span>
    </section>
    <section className={`birthday-scene birthday-scene--wishes${activeScene === 6 ? ' is-active' : ''}`} aria-labelledby="birthday-wishes-title" aria-hidden={activeScene !== 6} inert={activeScene !== 6}>
      <BirthdayWishesMailroom slug={slug} data={guests} previewMode={previewMode} loadError={guestLoadError} onRetry={retryGuestInteractions} />
      <span className="birthday-scene__number" aria-hidden="true">07 / 08</span>
    </section>
    <section className={`birthday-scene birthday-scene--finale${activeScene === 7 ? ' is-active' : ''}`} aria-labelledby="birthday-finale-title" aria-hidden={activeScene !== 7} inert={activeScene !== 7}>
      <div className="birthday-finale__art">
        <img className="birthday-finale__image" src="/assets/birthday/birthday-mission-complete.jpg" alt="" aria-hidden="true" loading={activeScene === 7 ? 'eager' : 'lazy'} />
        <h2 id="birthday-finale-title" className="birthday-finale__sr-title">اكتملت المهمة — عيد ميلاد سعيد {birthdayName}</h2>
        <p className="birthday-finale__age" dir="auto" aria-label={`العمر ${birthdayAge || 'غير محدد'}`}>{birthdayAge || '…'}</p>
        <p className="birthday-finale__name" dir="auto">{birthdayName || 'صاحب عيد الميلاد'}</p>
        <p className="birthday-finale__wish" dir="rtl">كل عام ورئيسنا الصغير بخير</p>
        <div className="birthday-finale__confetti" aria-hidden="true">{Array.from({ length: 14 }, (_, index) => <i key={index} />)}</div>
      </div>
      <span className="birthday-scene__number" aria-hidden="true">08 / 08</span>
    </section>
    </div>
    {Array.from({ length: 8 }, (_, index) => <span aria-hidden="true" className="birthday-story__scroll-stop" key={index} style={{ top: `${index * 135}vh` }} />)}
    </div>
  </main>
}

function weddingDate(value: string | null, zone: string) {
  if (!value) return null
  return formatInvitationLocalDate(value, zone, { dateStyle: 'full', timeStyle: 'short' })
}

function invitationContactUrl(brideName: string, groomName: string) {
  const phone = (import.meta.env.VITE_PUBLIC_WHATSAPP_PHONE ?? '201210143454').replace(/\D/g, '')
  if (!phone) return null
  const message = `مرحبًا، لدي استفسار عن دعوة ${brideName} و${groomName}.`
  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`
}

function shareInvitation(item: PublicInvitation, slug: string) {
  const url = new URL(`/api/v1/public/invitations/${encodeURIComponent(slug)}/share`, window.location.origin).toString()
  const details = [
    item.weddingDateTimeLocal && `الموعد: ${weddingDate(item.weddingDateTimeLocal, item.timeZoneId)}`,
    item.venueName && `المكان: ${item.venueName}`,
  ].filter(Boolean)
  const text = [`دعوة زفاف ${item.brideName} و${item.groomName}`, ...details, 'شاركوا فرحتنا'].join('\n')
  if (navigator.share) return navigator.share({ title: `دعوة زفاف ${item.brideName} و${item.groomName}`, text, url })
  return navigator.clipboard.writeText(url)
}

export function EditorialLuxuryTemplate({ item, slug, guests, previewMode = false }: InvitationTemplateProps) {
  const pageRef = useRef<HTMLElement>(null)
  const heroRef = useRef<HTMLElement>(null)
  const musicAudioRef = useRef<HTMLAudioElement>(null)
  const [envelopeOpened, setEnvelopeOpened] = useState(false)
  const [musicMuted, setMusicMuted] = useState(false)
  const [musicPlaying, setMusicPlaying] = useState(false)
  const date = weddingDate(item.weddingDateTimeLocal, item.timeZoneId)
  const contactUrl = invitationContactUrl(item.brideName, item.groomName)
  const customizations = item.customizations ?? {}
  const heroZoomValue = Number(customizations.heroZoom)
  const heroPositionXValue = Number(customizations.heroPositionX)
  const heroPositionYValue = Number(customizations.heroPositionY)
  const heroImageStyle = {
    '--hero-image-zoom': String(Number.isFinite(heroZoomValue) ? Math.min(200, Math.max(100, heroZoomValue)) / 100 : 1.03),
    '--hero-image-position-x': `${Number.isFinite(heroPositionXValue) ? Math.min(100, Math.max(0, heroPositionXValue)) : 50}%`,
    '--hero-image-position-y': `${Number.isFinite(heroPositionYValue) ? Math.min(100, Math.max(0, heroPositionYValue)) : 42}%`,
  } as CSSProperties
  const enabledKeys = new Set(item.features.filter((feature) => feature.isEnabled).map((feature) => feature.key))
  const countdownMessage = typeof customizations.countdown === 'string' ? customizations.countdown.trim() : ''
  const publicCustomizations = Object.entries(customizations).filter(([key, value]) => key !== 'countdown' && enabledKeys.has(key) && String(value).trim())
  const heroPortrait = item.media.find((media) => media.mediaType === 'Image')
  const uploadedAudioUrl = enabledKeys.has('music') ? item.media.find((media) => media.mediaType === 'Audio')?.url : undefined
  const invitationMusicUrl = guests?.musicEnabled && guests.musicUrl ? guests.musicUrl : uploadedAudioUrl
  const galleryImages = enabledKeys.has('gallery') ? item.media.filter((media) => media.mediaType === 'Image' && media.mediaId !== heroPortrait?.mediaId) : []
  const videos = enabledKeys.has('video') ? item.media.filter((media) => media.mediaType === 'Video') : []
  const groomFamily = findPersonalization(item, ['groom-family', 'grooms-family'], ['عائلة العريس', 'أسرة العريس', 'أهل العريس', 'groom family'])
  const brideFamily = findPersonalization(item, ['bride-family', 'brides-family'], ['عائلة العروس', 'أسرة العروس', 'أهل العروس', 'bride family'])
  const coupleMessage = findPersonalization(item, ['couple-message', 'romantic-message', 'love-note'], ['رسالة العروسين', 'رسالتنا', 'رسالة حب', 'رسالة شخصية', 'couple message', 'love note'])

  useEffect(() => {
    const page = pageRef.current
    if (!page) return
    const targets = page.querySelectorAll<HTMLElement>('[data-reveal]')
    if (!('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      targets.forEach((target) => target.classList.add('is-visible'))
      return
    }
    page.classList.add('has-reveal')
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue
        entry.target.classList.add('is-visible')
        observer.unobserve(entry.target)
      }
    }, { threshold: 0.16, rootMargin: '0px 0px -8% 0px' })
    targets.forEach((target) => observer.observe(target))
    return () => { observer.disconnect(); page.classList.remove('has-reveal') }
  }, [])

  useEffect(() => {
    if (!envelopeOpened || !invitationMusicUrl || !musicAudioRef.current) return
    const audio = musicAudioRef.current
    audio.muted = musicMuted
    void audio.play().catch(() => undefined)
  }, [envelopeOpened, invitationMusicUrl])

  useEffect(() => {
    const hero = heroRef.current
    if (!hero || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let frame = 0
    const update = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        const bounds = hero.getBoundingClientRect()
        hero.style.setProperty('--hero-parallax', `${Math.max(-28, Math.min(28, -bounds.top * 0.055))}px`)
      })
    }
    window.addEventListener('scroll', update, { passive: true })
    update()
    return () => { window.removeEventListener('scroll', update); cancelAnimationFrame(frame) }
  }, [])

  function openEnvelope() {
    const audio = musicAudioRef.current
    if (audio) {
      audio.muted = musicMuted
      void audio.play().then(() => setMusicPlaying(true)).catch(() => setMusicPlaying(false))
    }
    setEnvelopeOpened(true)
    window.setTimeout(() => heroRef.current?.querySelector<HTMLAnchorElement>('.editorial-luxury-scroll-cue')?.focus({ preventScroll: true }), 0)
  }

  function toggleInvitationMusic() {
    const audio = musicAudioRef.current
    const nextMuted = !musicMuted
    if (audio) {
      audio.muted = nextMuted
      if (!nextMuted) void audio.play().then(() => setMusicPlaying(true)).catch(() => setMusicPlaying(false))
      else setMusicPlaying(!audio.paused)
    }
    setMusicMuted(nextMuted)
  }

  return <article className={`public-invitation editorial-luxury editorial-luxury-page${envelopeOpened ? ' is-invitation-open' : ''}`} dir="rtl" ref={pageRef}>
    {invitationMusicUrl && <audio aria-hidden="true" className="guest-music__audio" loop muted={musicMuted} onPause={() => setMusicPlaying(false)} onPlay={() => setMusicPlaying(true)} preload="auto" ref={musicAudioRef} src={invitationMusicUrl} tabIndex={-1} />}
    <div className="editorial-luxury-petals editorial-luxury-petals--page" aria-hidden="true">
      {Array.from({ length: 12 }, (_, index) => <span className="editorial-luxury-falling-petal" key={`petal-${index}`} />)}
      {Array.from({ length: 6 }, (_, index) => <span className={`editorial-luxury-floating-flower editorial-luxury-floating-flower--${index + 1}`} key={`flower-${index}`}><FloralMark /><i>✿</i></span>)}
    </div>
    <section className={`editorial-luxury-envelope${envelopeOpened ? ' is-open' : ''}`} aria-label="مقدمة الدعوة" aria-hidden={envelopeOpened}>
      <div className="editorial-luxury-envelope__content">
        <FloralMark className="editorial-luxury-envelope__flower" />
        <p className="el-label">إلى أحبّائنا</p>
        <div className="editorial-luxury-envelope__paper"><span>بكل الحب</span><strong>{item.brideName}<i>و</i>{item.groomName}</strong></div>
        <div className="editorial-luxury-envelope__shape" aria-hidden="true"><span className="editorial-luxury-envelope__seal">✿</span></div>
        <button className="editorial-luxury-open" onClick={openEnvelope} type="button" aria-label="افتح دعوة الزفاف">
          <span>{envelopeOpened ? 'أهلًا بكم' : 'افتحوا دعوتنا'}</span><span aria-hidden="true">✦</span>
        </button>
        <a className="editorial-luxury-skip" href="#invitation-introduction" onClick={openEnvelope}>تخطي المقدمة</a>
      </div>
    </section>

    <section className="editorial-luxury-hero" id="invitation-hero" ref={heroRef}>
      {heroPortrait && <>
        <img aria-hidden="true" alt="" className="editorial-luxury-hero__image-backdrop" decoding="async" fetchPriority="low" src={heroPortrait.url} />
        <img className="editorial-luxury-hero__image" alt={`صورة للعروسين ${item.brideName} و${item.groomName}`} fetchPriority="high" src={heroPortrait.url} style={heroImageStyle} />
      </>}
      <div className="editorial-luxury-hero__shade" />
      <FloralMark className="editorial-luxury-hero__botanical editorial-luxury-hero__botanical--right" />
      <FloralMark className="editorial-luxury-hero__botanical editorial-luxury-hero__botanical--left" />
      <div className="editorial-luxury-hero__copy">
        <p className="el-label editorial-luxury-hero__kicker">دعوة إلى الفرح</p>
        <p className="editorial-luxury-hero__intro">بكل الحب والامتنان، نتمنى أن تكونوا معنا</p>
        <h1 className="editorial-luxury-hero__names"><span>{item.brideName}</span><i aria-hidden="true">و</i><span>{item.groomName}</span></h1>
        {date && <p className="editorial-luxury-hero__date">{date}</p>}
        <a className="editorial-luxury-scroll-cue" href="#invitation-introduction" aria-label="تابع تفاصيل الدعوة"><span />تابعوا الحكاية</a>
      </div>
      {!heroPortrait && <div className="editorial-luxury-hero__no-photo" aria-hidden="true">✿</div>}
      {!previewMode && <div className="editorial-luxury-hero__actions">
        <button className="el-button el-button--secondary" onClick={() => void shareInvitation(item, slug)} type="button">مشاركة الدعوة</button>
        {item.hasFinalPng && <a className="el-button el-button--secondary" download href={`/api/v1/public/invitations/${encodeURIComponent(slug)}/final-card`}>تنزيل البطاقة</a>}
      </div>}
    </section>

    <section className="editorial-luxury-introduction editorial-luxury-reveal" data-reveal id="invitation-introduction">
      <FloralMark className="editorial-luxury-section-flower" />
      <p className="el-label">حكاية قلبين</p>
      <h2>بداية عمرٍ<br /><em>من الحب والمودة</em></h2>
      <p>يسعدنا أن تشاركونا لحظة ننتظرها بكل الحب.</p>
      <span className="editorial-luxury-rule" aria-hidden="true" />
    </section>

    {coupleMessage && <section className="editorial-luxury-love-note editorial-luxury-reveal" data-reveal>
      <p className="el-label">من القلب</p><blockquote>{coupleMessage}</blockquote><span className="editorial-luxury-love-note__sign">{item.brideName}<i>و</i>{item.groomName}</span>
      <FloralMark className="editorial-luxury-love-note__flower" />
    </section>}

    {(brideFamily || groomFamily) && <section className="editorial-luxury-families editorial-luxury-reveal" data-reveal>
      {brideFamily && <div className="editorial-luxury-family"><FloralMark className="editorial-luxury-family__flower" /><p className="el-label">بمحبة أهل العروس</p><h2>عائلة {item.brideName}</h2><p>{brideFamily}</p></div>}
      {groomFamily && <div className="editorial-luxury-family"><FloralMark className="editorial-luxury-family__flower" /><p className="el-label">بمحبة أهل العريس</p><h2>عائلة {item.groomName}</h2><p>{groomFamily}</p></div>}
    </section>}

    {galleryImages.length > 0 && <section className="editorial-luxury-gallery-section editorial-luxury-reveal" data-reveal>
      <header className="editorial-luxury-section-heading"><p className="el-label">فصول من حكايتنا</p><h2>لحظات نحبّها</h2><FloralMark className="editorial-luxury-section-heading__flower" /></header>
      <div className="editorial-luxury-gallery">{galleryImages.map((media, index) => <figure className={`editorial-luxury-gallery__item editorial-luxury-gallery__item--${index % 4}`} data-reveal key={media.mediaId} style={{ transitionDelay: `${Math.min(index * 120, 840)}ms` }}><img alt={`صورة من لحظات العروسين ${item.brideName} و${item.groomName}`} loading="lazy" src={media.url} /></figure>)}</div>
    </section>}

    {videos.length > 0 && <section className="editorial-luxury-film-section editorial-luxury-reveal" data-reveal>
      <header className="editorial-luxury-section-heading"><p className="el-label">صورة تتحرك، وذكرى تبقى</p><h2>مشهد من حكايتنا</h2></header>
      <InvitationVideo src={videos[0].url} />
      {videos.length > 1 && <div className="editorial-luxury-film-gallery">{videos.slice(1).map((video) => <InvitationVideo key={video.mediaId} src={video.url} />)}</div>}
    </section>}

    {publicCustomizations.length > 0 && <section className="editorial-luxury-extra editorial-luxury-reveal" data-reveal>
      <header className="editorial-luxury-section-heading"><p className="el-label">تفاصيل صغيرة، بفرحة كبيرة</p><h2>أعددنا لكم</h2></header>
      <dl>{publicCustomizations.map(([key, value]) => <div key={key}><dt>{item.features.find((feature) => feature.key === key)?.name ?? key}</dt><dd>{String(value)}</dd></div>)}</dl>
    </section>}

    {enabledKeys.has('countdown') && item.weddingDateTimeLocal && <div className="editorial-luxury-reveal" data-reveal><InvitationCountdown dateTime={item.weddingDateTimeLocal} timeZone={item.timeZoneId} postEventMessage={countdownMessage} editorialLuxury /></div>}
    {(date || item.venueName || item.venueAddress || item.locationUrl) && <section className="editorial-luxury-event editorial-luxury-reveal" data-reveal>
      <FloralMark className="editorial-luxury-event__flower" />
      <header className="editorial-luxury-section-heading"><p className="el-label">ننتظركم بكل الشوق</p><h2>موعدنا ومكاننا</h2></header>
      <dl>{date && <div><dt>التاريخ والوقت</dt><dd>{date}</dd></div>}{item.venueName && <div><dt>المكان</dt><dd>{item.venueName}</dd></div>}{item.venueAddress && <div><dt>العنوان</dt><dd>{item.venueAddress}</dd></div>}</dl>
      {item.locationUrl && <a className="editorial-luxury-map" href={item.locationUrl} rel="noreferrer" target="_blank">افتحوا الموقع على الخريطة <span aria-hidden="true">↗</span></a>}
    </section>}

    {previewMode ? <div className="editorial-luxury-reveal" data-reveal><InvitationInteractionPreview enabledKeys={enabledKeys} editorialLuxury /></div> : guests && <div className="editorial-luxury-reveal" data-reveal><GuestInteractionsPanel slug={slug} data={guests} editorialLuxury musicAudioRef={musicAudioRef} musicMuted={musicMuted} musicPlaying={musicPlaying} musicUrlOverride={invitationMusicUrl} musicControlVisible={envelopeOpened} onPlaybackChange={setMusicPlaying} onToggleMusic={toggleInvitationMusic} /></div>}

    <footer className="editorial-luxury-closing editorial-luxury-reveal" data-reveal>
      <FloralMark className="editorial-luxury-closing__flower" /><p className="el-label">إلى أن نلتقي</p><p className="editorial-luxury-closing__message">وجودكم هو أجمل هدية، وفرحتنا لا تكتمل إلا بكم</p>
      <h2>{item.brideName}<i>و</i>{item.groomName}</h2>{date && <p className="editorial-luxury-closing__date">{date}</p>}
      <span className="editorial-luxury-closing__ornament" aria-hidden="true">❧</span>
      {contactUrl && <a className="editorial-luxury-contact-link" href={contactUrl} rel="noreferrer" target="_blank">للاستفسار عن الدعوة تواصلوا معنا عبر واتساب <span aria-hidden="true">↗</span></a>}
      <InvitationDeveloperCredit className="editorial-luxury-developer-credit" />
    </footer>
  </article>
}

function findPersonalization(item: PublicInvitation, keyHints: string[], nameHints: string[]): string {
  const normalizedKeys = keyHints.map((hint) => hint.toLocaleLowerCase())
  const normalizedNames = nameHints.map((hint) => hint.toLocaleLowerCase())
  for (const [key, rawValue] of Object.entries(item.customizations ?? {})) {
    if (!item.features.some((feature) => feature.key === key && feature.isEnabled)) continue
    const featureName = item.features.find((feature) => feature.key === key)?.name.toLocaleLowerCase() ?? ''
    const normalizedKey = key.toLocaleLowerCase()
    if (!normalizedKeys.some((hint) => normalizedKey.includes(hint)) && !normalizedNames.some((hint) => featureName.includes(hint))) continue
    const value = String(rawValue).trim()
    if (value) return value
  }
  return ''
}

function FloralMark({ className = '' }: { className?: string }) {
  return <svg className={`editorial-luxury-floral ${className}`} viewBox="0 0 120 180" fill="none" aria-hidden="true" focusable="false">
    <path d="M60 174C64 130 57 92 60 49M59 117C35 111 23 96 18 77M61 137C86 128 99 109 104 88M60 91C76 80 83 63 81 45" />
    <path d="M18 77C32 75 43 81 50 93C34 98 22 92 18 77ZM104 88C89 84 77 91 70 105C87 110 99 103 104 88ZM81 45C68 48 61 59 62 73C77 71 84 61 81 45Z" />
    <path d="M42 40c-8-8-7-20 2-26 3 10 2 19-2 26Zm18-3c-7-9-5-21 5-26 2 10 0 19-5 26Zm16 5c-4-11 2-22 13-24-2 10-6 19-13 24ZM54 30c-3-12 5-22 16-22-4 10-9 17-16 22Z" />
  </svg>
}

export function DefaultInvitationTemplate({ item, slug, guests, previewMode = false }: InvitationTemplateProps) {
  const date = weddingDate(item.weddingDateTimeLocal, item.timeZoneId)
  const customizations = item.customizations ?? {}
  const enabledKeys = new Set(item.features.filter((feature) => feature.isEnabled).map((feature) => feature.key))
  const countdownMessage = typeof customizations.countdown === 'string' ? customizations.countdown.trim() : ''
  const details = Object.entries(customizations).filter(([key, value]) => key !== 'countdown' && enabledKeys.has(key) && String(value).trim())
  const galleryImages = enabledKeys.has('gallery') ? item.media.filter((media) => media.mediaType === 'Image') : []
  const videos = enabledKeys.has('video') ? item.media.filter((media) => media.mediaType === 'Video') : []
  const uploadedAudioUrl = enabledKeys.has('music') ? item.media.find((media) => media.mediaType === 'Audio')?.url : undefined

  return <article className="public-invitation" dir="rtl">
    <section className="public-invitation-hero">
      <p className="public-invitation-kicker">دعوة زفاف</p><div className="public-invitation-ornament" aria-hidden="true">✦</div>
      <p className="public-invitation-intro">بكل الحب والفرح، ندعوكم لمشاركتنا أجمل أيامنا</p>
      <h1>{item.brideName}<span>&amp;</span>{item.groomName}</h1><p className="public-invitation-template">{item.templateName}</p>
      {date && <p className="public-invitation-date">{date}</p>}{item.venueName && <p className="public-invitation-venue">{item.venueName}</p>}
      {item.venueAddress && <p className="public-invitation-address">{item.venueAddress}</p>}
      {item.locationUrl && <a className="public-invitation-map" href={item.locationUrl} rel="noreferrer" target="_blank">افتح الموقع</a>}
      {!previewMode && <button className="primary-button" onClick={() => void shareInvitation(item, slug)} type="button">مشاركة الدعوة</button>}
      {!previewMode && item.hasFinalPng && <a className="public-invitation-card-download" download href={`/api/v1/public/invitations/${encodeURIComponent(slug)}/final-card`}>تنزيل بطاقة الدعوة</a>}
    </section>
    {enabledKeys.has('countdown') && item.weddingDateTimeLocal && <InvitationCountdown dateTime={item.weddingDateTimeLocal} timeZone={item.timeZoneId} postEventMessage={countdownMessage} />}
    {details.length > 0 && <section className="public-invitation-section"><h2>تفاصيل إضافية</h2><dl className="public-invitation-details">{details.map(([key, value]) => <div key={key}><dt>{item.features.find((feature) => feature.key === key)?.name ?? key}</dt><dd>{String(value)}</dd></div>)}</dl></section>}
    {galleryImages.length > 0 && <section className="public-invitation-section"><h2>لحظاتنا</h2><div className="public-invitation-gallery">{galleryImages.map((media) => <img key={media.mediaId} alt="صورة من الدعوة" loading="lazy" src={media.url} />)}</div></section>}
    {videos.map((media) => <section className="public-invitation-section" key={media.mediaId}><video controls playsInline preload="metadata" src={media.url} /></section>)}
    {previewMode ? <InvitationInteractionPreview enabledKeys={enabledKeys} /> : guests && <GuestInteractionsPanel slug={slug} data={guests} musicUrlOverride={guests.musicUrl ?? uploadedAudioUrl} />}
    <footer className="public-invitation-footer">
      <p>بكل الحب، ننتظر حضوركم ومشاركتكم فرحتنا</p>
      <InvitationDeveloperCredit className="public-invitation-developer-credit" />
    </footer>
  </article>
}

function InvitationDeveloperCredit({ className }: { className: string }) {
  return <div className={className}>
    <span>ENG.Tomas Samy</span>
    <a href="tel:+201210143454" dir="ltr">01210143454</a>
  </div>
}

function InvitationInteractionPreview({ enabledKeys, editorialLuxury = false }: { enabledKeys: Set<string>; editorialLuxury?: boolean }) {
  const hasRsvp = enabledKeys.has('rsvp')
  const hasMessages = enabledKeys.has('guest-messages')
  if (!hasRsvp && !hasMessages) return null

  const sectionClass = editorialLuxury
    ? 'public-invitation-section editorial-luxury-section guest-interactions editorial-luxury-interactions invitation-preview-interactions'
    : 'public-invitation-section guest-interactions invitation-preview-interactions'

  return <section className={sectionClass}>
    {hasRsvp && <div className={editorialLuxury ? 'editorial-luxury-interactions__group' : ''}>
      {editorialLuxury ? <header className="editorial-luxury-section__heading"><p className="el-label">يسعدنا حضوركم</p><h2 className="el-title">تأكيد الحضور</h2></header> : <h2>تأكيد الحضور</h2>}
      <form className="customer-form" onSubmit={(event) => event.preventDefault()}>
        <label>الاسم (اختياري)</label><input aria-label="معاينة حقل الاسم" disabled placeholder="اسم الضيف" />
        <label>هل ستحضرون؟</label><select aria-label="معاينة اختيار الحضور" disabled defaultValue="Yes"><option value="Yes">نعم، سأحضر</option><option value="No">أعتذر عن الحضور</option></select>
        <p className="invitation-preview-interactions__note">هذه معاينة لشكل النموذج؛ تأكيد الحضور يتاح بعد نشر الدعوة.</p>
        <button className="primary-button" disabled type="button">حفظ الرد</button>
      </form>
    </div>}
    {hasMessages && <div className={editorialLuxury ? 'editorial-luxury-interactions__group' : ''}>
      {editorialLuxury ? <header className="editorial-luxury-section__heading"><p className="el-label">كلماتكم تفرحنا</p><h2 className="el-title">رسائل التهنئة</h2></header> : <h2>رسائل التهنئة</h2>}
      <form className="customer-form" onSubmit={(event) => event.preventDefault()}>
        <label>رسالتكم</label><textarea aria-label="معاينة حقل رسالة التهنئة" disabled placeholder="اكتبوا كلمات التهنئة هنا" rows={3} />
        <p className="invitation-preview-interactions__note">إرسال الرسائل يتاح بعد نشر الدعوة.</p>
        <button className="primary-button" disabled type="button">إرسال التهنئة</button>
      </form>
    </div>}
  </section>
}

function InvitationVideo({ src }: { src: string }) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [isPlaying, setIsPlaying] = useState(false)
  function playVideo() { void videoRef.current?.play().catch(() => setIsPlaying(false)) }

  return <div className={`editorial-luxury-video${isPlaying ? ' editorial-luxury-video--playing' : ''}`}>
    <video aria-label="فيديو من حكاية العروسين" controls playsInline preload="metadata" ref={videoRef} src={src} onEnded={() => setIsPlaying(false)} onPause={() => setIsPlaying(false)} onPlay={() => setIsPlaying(true)} />
    {!isPlaying && <button aria-label="تشغيل فيديو العروسين" className="editorial-luxury-video__play" onClick={playVideo} type="button"><span aria-hidden="true">▶</span></button>}
  </div>
}

function InvitationCountdown({ dateTime, timeZone, postEventMessage, editorialLuxury = false, eventKind = 'wedding', id, cinematic = false }: { dateTime: string | null; timeZone: string; postEventMessage: string; editorialLuxury?: boolean; eventKind?: 'wedding' | 'birthday'; id?: string; cinematic?: boolean }) {
  const eventTime = dateTime ? invitationLocalDateToEpoch(dateTime, timeZone) : null
  const [now, setNow] = useState(() => Date.now())
  const hasEnded = eventTime !== null && now >= eventTime

  useEffect(() => {
    if (eventTime === null || hasEnded) return
    const interval = window.setInterval(() => {
      const currentTime = Date.now()
      setNow(currentTime)
      if (currentTime >= eventTime) window.clearInterval(interval)
    }, 1000)
    return () => window.clearInterval(interval)
  }, [eventTime, hasEnded])

  if (eventTime === null && !cinematic) return null
  const sectionClass = eventKind === 'birthday'
    ? 'birthday-countdown'
    : editorialLuxury
    ? 'public-invitation-section editorial-luxury-section invitation-countdown editorial-luxury-countdown'
    : 'public-invitation-section invitation-countdown'
  if (cinematic && hasEnded) return <div id={id} className="countdown-display__ended" role="status"><strong>IT&apos;S PARTY TIME!</strong><span>{postEventMessage || 'The celebration is here.'}</span></div>
  if (cinematic && eventTime === null) return <div id={id} className="countdown-display__ended" role="status"><strong>COUNTDOWN TO THE PARTY</strong><span>Birthday details are coming soon.</span></div>
  if (hasEnded) return <section id={id} className={`${sectionClass} invitation-countdown--ended`}><h2>{eventKind === 'birthday' ? 'انتهى الاحتفال' : 'موعدنا السعيد'}</h2><p>{postEventMessage || (eventKind === 'birthday' ? 'شكرًا لمشاركتكم فرحتنا.' : 'تمّ الزفاف، ونشكركم على مشاركتكم فرحتنا.')}</p></section>
  const remainingSeconds = Math.max(0, Math.ceil(((eventTime ?? Date.now()) - now) / 1000))
  const parts = [
    { value: Math.floor(remainingSeconds / 86400), label: 'أيام' },
    { value: Math.floor((remainingSeconds % 86400) / 3600), label: 'ساعات' },
    { value: Math.floor((remainingSeconds % 3600) / 60), label: 'دقائق' },
    { value: remainingSeconds % 60, label: 'ثوانٍ' },
  ]
  if (cinematic) return <div id={id} className="countdown-display__values" role="timer" aria-label="Live birthday countdown" aria-live="off">
    {parts.map((part) => <div className="countdown-display__unit" key={part.label}><strong>{cinematicCountdownNumber.format(part.value)}</strong><span className="countdown-display__unit-label">{part.label}</span></div>)}
  </div>
  return <section id={id} className={sectionClass} aria-label={eventKind === 'birthday' ? 'الوقت المتبقي حتى عيد الميلاد' : 'الوقت المتبقي حتى موعد الزفاف'} role="timer" aria-live="off">
    {editorialLuxury ? <header className="editorial-luxury-section__heading"><p className="el-label">نترقب لقاءكم</p><h2 className="el-title">نعدّ الأيام لفرحتنا</h2></header> : <h2>نعدّ الأيام للقائكم</h2>}
    <div className="invitation-countdown__parts">{parts.map((part) => <div key={part.label}><strong key={editorialLuxury ? `${part.label}-${part.value}` : part.label}>{countdownNumber.format(part.value)}</strong><span>{part.label}</span></div>)}</div>
  </section>
}

export function BirthdayWishesPreviewPage() {
  return <main className="birthday-opening" dir="ltr"><div className="birthday-story__stage birthday-wishes-preview-stage"><section className="birthday-scene birthday-scene--wishes is-active"><BirthdayWishesMailroom slug="" data={{ rsvpEnabled: false, maximumAccompanyingPeople: null, guestCountEnabled: false, expectedAttendance: 0, messagesEnabled: true, messages: [], musicEnabled: false, musicTrack: null, musicUrl: null }} previewMode startWithComposer /></section></div></main>
}

function BirthdayWishesMailroom({ slug, data, previewMode = false, loadError, onRetry, startWithComposer = false }: { slug: string; data: GuestInteractions | undefined; previewMode?: boolean; loadError?: string; onRetry?: () => void; startWithComposer?: boolean }) {
  const queryClient = useQueryClient()
  const sending = useRef(false)
  const [panel, setPanel] = useState<'compose' | 'received' | 'letter' | null>(startWithComposer ? 'compose' : null)
  const [selectedWish, setSelectedWish] = useState<GuestInteractions['messages'][number] | null>(null)
  const [senderName, setSenderName] = useState('')
  const [wish, setWish] = useState('')
  const [validationError, setValidationError] = useState('')
  const [delivered, setDelivered] = useState(false)
  const wishes = data?.messages ?? []
  useEffect(() => {
    if (!panel) return
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === 'Escape') { setPanel(null); setSelectedWish(null) } }
    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [panel])
  const messageMutation = useMutation({
    mutationFn: () => submitGuestMessage(slug, { guestName: senderName.trim(), message: wish.trim() }),
    onSuccess: async () => {
      setSenderName('')
      setWish('')
      setValidationError('')
      setPanel(null)
      setDelivered(true)
      await queryClient.invalidateQueries({ queryKey: ['guest-interactions', slug] })
    },
    onSettled: () => { sending.current = false },
  })
  useEffect(() => {
    if (!delivered) return
    const timer = window.setTimeout(() => setDelivered(false), 2400)
    return () => window.clearTimeout(timer)
  }, [delivered])

  function sendWish(event: FormEvent) {
    event.preventDefault()
    if (sending.current || messageMutation.isPending) return
    if (!senderName.trim() || !wish.trim()) {
      setValidationError('Please enter your name and a birthday wish.')
      return
    }
    setValidationError('')
    if (previewMode) {
      setValidationError('Preview only — your wish will not be sent or saved.')
      return
    }
    sending.current = true
    messageMutation.mutate()
  }

  function openWish(item: GuestInteractions['messages'][number]) {
    setSelectedWish(item)
    setPanel('letter')
  }

  return <div className={`birthday-wishes${delivered ? ' has-delivery' : ''}`}>
    <img className="birthday-wishes__background" src="/assets/birthday/birthday-wishes-mailbox.jpg" alt="" aria-hidden="true" loading="eager" />
    <img className="birthday-wishes__delivery-scene" src="/assets/birthday/birthday-wishes-delivery.jpg" alt="" aria-hidden="true" />
    <div className="birthday-wishes__shade" />
    <div className="birthday-wishes__envelope-flight" aria-hidden="true"><span>♛</span></div>
    <div className="birthday-wishes__sparkles" aria-hidden="true"><i /><i /><i /><i /><i /><i /></div>
    <div className="birthday-wishes__counter" role="status" aria-live="polite">
      <span className="birthday-wishes__counter-crown" aria-hidden="true">♛</span>
      {data ? <strong>{wishes.length} {wishes.length === 1 ? 'SPECIAL WISH' : 'SPECIAL WISHES'}</strong> : <strong>{previewMode ? 'PREVIEW' : loadError ? 'WISHES UNAVAILABLE' : 'LOADING WISHES…'}</strong>}
      <small>{wishes.length === 1 ? 'A lovely note for the Little Boss' : 'MESSAGES RECEIVED'}</small>
    </div>
    <h2 id="birthday-wishes-title" className="birthday-wishes__title">BIRTHDAY WISHES</h2>
    <p className="birthday-wishes__subtitle">A little note can make a very big day</p>
    {delivered && <div className="birthday-wishes__success" role="status"><strong>YOUR WISH HAS BEEN DELIVERED!</strong><span>The Little Boss will love your special message!</span></div>}
    {data && !data.messagesEnabled && !previewMode && <p className="birthday-wishes__unavailable" role="status">Birthday wishes are currently unavailable.</p>}
    {!data && loadError && <div className="birthday-wishes__load-error" role="alert"><span>{loadError}</span>{onRetry && <button onClick={onRetry} type="button">RETRY</button>}</div>}
    <div className="birthday-wishes__actions">
      <button className="birthday-wishes__write" type="button" disabled={!data?.messagesEnabled} onClick={() => { messageMutation.reset(); setValidationError(''); setPanel('compose') }}>WRITE A WISH <span aria-hidden="true">✉</span></button>
      <button className="birthday-wishes__received" type="button" disabled={!data?.messagesEnabled} onClick={() => setPanel('received')}>OPEN RECEIVED WISHES <span aria-hidden="true">⌄</span></button>
    </div>
    {data?.messagesEnabled && wishes.length === 0 && <p className="birthday-wishes__empty">THE LITTLE BOSS IS WAITING FOR HIS FIRST WISH!</p>}

    {panel === 'compose' && <div className="birthday-wishes__modal" role="dialog" aria-modal="true" aria-labelledby="birthday-wishes-compose-title" onClick={() => setPanel(null)}>
      <button className="birthday-wishes__close" type="button" aria-label="Close letter" onClick={() => setPanel(null)}>×</button>
      <div className="birthday-wishes__letter-art" onClick={(event) => event.stopPropagation()}>
        <img src="/assets/birthday/birthday-wishes-letter.jpg" alt="" aria-hidden="true" />
        <form className="birthday-wishes__form" onSubmit={sendWish}>
          <h3 id="birthday-wishes-compose-title">WRITE A WISH</h3>
          <label htmlFor="birthday-wish-sender">Your name</label>
          <input id="birthday-wish-sender" required maxLength={150} autoComplete="name" autoFocus value={senderName} onChange={(event) => setSenderName(event.target.value)} />
          <label htmlFor="birthday-wish-message">Your birthday message</label>
          <textarea id="birthday-wish-message" required maxLength={2000} rows={4} placeholder="Write a special birthday wish for the Little Boss..." value={wish} onChange={(event) => setWish(event.target.value)} />
          {validationError && <p className="birthday-wishes__error" role="alert">{validationError}</p>}
          {messageMutation.isError && <p className="birthday-wishes__error" role="alert">{messageMutation.error.message}</p>}
          <button type="submit" disabled={messageMutation.isPending}>{previewMode ? 'PREVIEW ONLY · NO MESSAGE SENT' : messageMutation.isPending ? 'DELIVERING…' : 'SEAL & SEND'}</button>
        </form>
      </div>
    </div>}

    {panel === 'received' && <div className="birthday-wishes__modal" role="dialog" aria-modal="true" aria-labelledby="birthday-wishes-received-title" onClick={() => setPanel(null)}>
      <button className="birthday-wishes__close" type="button" aria-label="Close received wishes" onClick={() => setPanel(null)}>×</button>
      <div className="birthday-wishes__collection" onClick={(event) => event.stopPropagation()}>
        <h3 id="birthday-wishes-received-title">RECEIVED WISHES</h3>
        {wishes.length ? <div className="birthday-wishes__envelopes">{wishes.map((item) => <button className="birthday-wishes__envelope" key={item.guestMessageId} type="button" onClick={() => openWish(item)}><span aria-hidden="true">♛</span><strong>{item.guestName || 'A FRIEND'}</strong><small>OPEN LETTER</small></button>)}</div> : <p className="birthday-wishes__empty-state">THE LITTLE BOSS IS WAITING FOR HIS FIRST WISH!</p>}
      </div>
    </div>}

    {panel === 'letter' && selectedWish && <div className="birthday-wishes__modal" role="dialog" aria-modal="true" aria-labelledby="birthday-wishes-letter-title" onClick={() => { setPanel('received'); setSelectedWish(null) }}>
      <button className="birthday-wishes__close" type="button" aria-label="Close wish" onClick={() => { setPanel('received'); setSelectedWish(null) }}>×</button>
      <article className="birthday-wishes__opened-letter" onClick={(event) => event.stopPropagation()}>
        <img src="/assets/birthday/birthday-wishes-letter.jpg" alt="" aria-hidden="true" />
        <div className="birthday-wishes__letter-copy"><h3 id="birthday-wishes-letter-title">A WISH FOR THE LITTLE BOSS</h3><strong>{selectedWish.guestName || 'A FRIEND'}</strong><p>{selectedWish.message}</p><time dateTime={selectedWish.submittedAt}>{new Intl.DateTimeFormat('en', { dateStyle: 'medium' }).format(new Date(selectedWish.submittedAt))}</time></div>
      </article>
    </div>}
  </div>
}

function GuestInteractionsPanel({ slug, data, editorialLuxury = false, musicAudioRef, musicMuted = false, musicPlaying = false, musicUrlOverride, musicControlVisible = true, onPlaybackChange, onToggleMusic, sectionMode = 'all' }: {
  slug: string
  data: GuestInteractions
  editorialLuxury?: boolean
  musicAudioRef?: RefObject<HTMLAudioElement | null>
  musicMuted?: boolean
  musicPlaying?: boolean
  musicUrlOverride?: string
  musicControlVisible?: boolean
  onPlaybackChange?: (playing: boolean) => void
  onToggleMusic?: () => void
  sectionMode?: 'all' | 'rsvp' | 'messages'
}) {
  const localMusicAudioRef = useRef<HTMLAudioElement>(null)
  const [localMusicMuted, setLocalMusicMuted] = useState(false)
  const [localMusicPlaying, setLocalMusicPlaying] = useState(false)
  const activeMusicAudioRef = musicAudioRef ?? localMusicAudioRef
  const activeMusicMuted = musicAudioRef ? musicMuted : localMusicMuted
  const activeMusicPlaying = musicAudioRef ? musicPlaying : localMusicPlaying
  const queryClient = useQueryClient()
  const tokenKey = `wedlink:rsvp:${slug}`
  const [response, setResponse] = useState<'Yes' | 'No'>('Yes')
  const [guestName, setGuestName] = useState('')
  const [companions, setCompanions] = useState('0')
  const [messageName, setMessageName] = useState('')
  const [message, setMessage] = useState('')
  const rsvpMutation = useMutation({
    mutationFn: () => submitRsvp(slug, { response, guestName, accompanyingPeople: response === 'Yes' ? Number(companions || 0) : 0, editToken: localStorage.getItem(tokenKey) }),
    onSuccess: async (result) => { localStorage.setItem(tokenKey, result.editToken); await queryClient.invalidateQueries({ queryKey: ['guest-interactions', slug] }) },
  })
  const messageMutation = useMutation({
    mutationFn: () => submitGuestMessage(slug, { guestName: messageName, message }),
    onSuccess: async () => { setMessage(''); await queryClient.invalidateQueries({ queryKey: ['guest-interactions', slug] }) },
  })
  function sendRsvp(event: FormEvent) { event.preventDefault(); rsvpMutation.mutate() }
  function sendMessage(event: FormEvent) { event.preventDefault(); messageMutation.mutate() }
  function toggleMusic() {
    if (onToggleMusic) { onToggleMusic(); return }
    const audio = activeMusicAudioRef.current
    const nextMuted = activeMusicPlaying ? !activeMusicMuted : false
    if (audio) {
      audio.muted = nextMuted
      if (!nextMuted) void audio.play().then(() => { onPlaybackChange?.(true); setLocalMusicPlaying(true) }).catch(() => { onPlaybackChange?.(false); setLocalMusicPlaying(false) })
    }
    setLocalMusicMuted(nextMuted)
  }
  useEffect(() => {
    if (editorialLuxury || !data.musicEnabled || !(musicUrlOverride || data.musicUrl)) return
    const audio = activeMusicAudioRef.current
    if (!audio) return
    void audio.play().then(() => setLocalMusicPlaying(true)).catch(() => undefined)
  }, [data.musicEnabled, data.musicUrl, editorialLuxury, musicUrlOverride])
  const sectionClass = editorialLuxury
    ? 'public-invitation-section editorial-luxury-section guest-interactions editorial-luxury-interactions'
    : 'public-invitation-section guest-interactions'
  const groupClass = editorialLuxury ? 'editorial-luxury-interactions__group' : ''

  return <section className={sectionClass}>
    {sectionMode !== 'messages' && data.guestCountEnabled && <p className="guest-attendance-count">عدد الحضور المؤكد: <strong>{data.expectedAttendance}</strong></p>}
    {sectionMode !== 'messages' && data.rsvpEnabled && <div className={groupClass}>{editorialLuxury ? <header className="editorial-luxury-section__heading"><p className="el-label">يسعدنا حضوركم</p><h2 className="el-title">تأكيد الحضور</h2></header> : <h2>تأكيد الحضور</h2>}<form className="customer-form" onSubmit={sendRsvp}>
      <label htmlFor="guest-rsvp-name">الاسم (اختياري)</label><input id="guest-rsvp-name" maxLength={150} value={guestName} onChange={(event) => setGuestName(event.target.value)} />
      <label htmlFor="guest-rsvp-response">هل ستحضرون؟</label><select id="guest-rsvp-response" value={response} onChange={(event) => setResponse(event.target.value as 'Yes' | 'No')}><option value="Yes">نعم، سأحضر</option><option value="No">أعتذر عن الحضور</option></select>
      {response === 'Yes' && <><label htmlFor="guest-rsvp-companions">عدد المرافقين الإضافيين</label><input id="guest-rsvp-companions" type="text" inputMode="numeric" pattern="[0-9]*" value={companions} onChange={(event) => setCompanions(event.target.value.replace(/[^0-9]/g, ''))} /></>}
      {rsvpMutation.isError && <p className="form-error" role="alert">{rsvpMutation.error.message}</p>}
      {rsvpMutation.isSuccess && <p className="success-message" role="status">تم حفظ تأكيد الحضور. يمكنك تحديث ردك من هذا المتصفح.</p>}
      <button className="primary-button" disabled={rsvpMutation.isPending} type="submit">{rsvpMutation.isPending ? 'جارٍ الإرسال...' : 'حفظ الرد'}</button>
    </form></div>}
    {sectionMode !== 'messages' && data.musicEnabled && (data.musicUrl || musicUrlOverride) && <div className={`guest-music ${groupClass}`}>
      {!musicAudioRef && <audio aria-hidden="true" className="guest-music__audio" loop muted={activeMusicMuted} onPause={() => { onPlaybackChange?.(false); setLocalMusicPlaying(false) }} onPlay={() => { onPlaybackChange?.(true); setLocalMusicPlaying(true) }} preload="auto" ref={activeMusicAudioRef} src={musicUrlOverride ?? data.musicUrl ?? undefined} tabIndex={-1} />}
      {musicControlVisible && <button aria-label={activeMusicPlaying && !activeMusicMuted ? 'كتم الموسيقى' : 'تشغيل الموسيقى'} aria-pressed={activeMusicMuted} className="guest-music__toggle" onClick={toggleMusic} type="button">
        <span aria-hidden="true">{activeMusicPlaying && !activeMusicMuted ? '♪' : '♪̸'}</span><span>{activeMusicPlaying && !activeMusicMuted ? 'كتم الموسيقى' : 'تشغيل الموسيقى'}</span>
      </button>}
    </div>}
    {sectionMode !== 'rsvp' && data.messagesEnabled && <div className={`guest-messages ${groupClass}`}>{editorialLuxury ? <header className="editorial-luxury-section__heading"><p className="el-label">كلماتكم تفرحنا</p><h2 className="el-title">رسائل التهنئة</h2></header> : <h2>رسائل التهنئة</h2>}<form className="customer-form" onSubmit={sendMessage}>
      <label htmlFor="guest-message-name">اسمك (اختياري)</label><input id="guest-message-name" maxLength={150} value={messageName} onChange={(event) => setMessageName(event.target.value)} />
      <label htmlFor="guest-message-text">رسالتك</label><textarea id="guest-message-text" required maxLength={2000} rows={3} value={message} onChange={(event) => setMessage(event.target.value)} />
      {messageMutation.isError && <p className="form-error" role="alert">{messageMutation.error.message}</p>}
      {messageMutation.isSuccess && <p className="success-message" role="status">وصلت رسالتك، شكرًا لك.</p>}
      <button className="primary-button" disabled={messageMutation.isPending} type="submit">إرسال التهنئة</button>
    </form><div className="public-guest-messages">{data.messages.map((item) => <article key={item.guestMessageId}><strong>{item.guestName || 'ضيف'}</strong><p>{item.message}</p></article>)}</div></div>}
  </section>
}

