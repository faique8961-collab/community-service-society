import { lazy, Suspense, useEffect, useState } from 'react'
import { Routes, Route, NavLink, Link, useParams, useLocation } from 'react-router-dom'
import { ArrowRight, ArrowUpRight, Menu, X, Instagram, Facebook, Linkedin, Youtube, HeartHandshake, HandHeart, Users } from 'lucide-react'
import { society } from './data/content'
import { supabase } from './lib/supabase'
import { usePublishedEvents } from './hooks/usePublishedEvents'
import { usePublishedGallery } from './hooks/usePublishedGallery'
import { usePublishedAnnouncements } from './hooks/usePublishedAnnouncements'

const Admin = lazy(() => import('./pages/Admin'))

function Header({ branding }) {
  const [open, setOpen] = useState(false)
  const links = [['Home', '/'], ['About', '/about'], ['Events', '/events'], ['Our Team', '/team'], ['Gallery', '/gallery']]

  return (
    <header className="site-header">
      <Link className="brand" to="/" aria-label="MCS Community Service Society home">
        {branding.societyLogoUrl && <img className="brand-society-logo" src={branding.societyLogoUrl} alt={`${branding.nameLine1} ${branding.nameLine2} logo`} onError={e => { e.currentTarget.style.display = 'none' }} />}
        {branding.universityLogoUrl && <img className="brand-university-logo" src={branding.universityLogoUrl} alt="University logo" onError={e => { e.currentTarget.style.display = 'none' }} />}
        <span><strong>{branding.nameLine1}</strong><small>{branding.nameLine2}</small></span>
      </Link>
      <nav className={open ? 'nav nav-open' : 'nav'}>
        {links.map(([name, path]) => (
          <NavLink end={path === '/'} key={path} to={path} onClick={() => setOpen(false)}>{name}</NavLink>
        ))}
        <Link className="nav-cta" to="/get-involved" onClick={() => setOpen(false)}>Volunteer <ArrowUpRight size={15} /></Link>
      </nav>
      <button className="mobile-toggle" onClick={() => setOpen(!open)} aria-label="Toggle navigation">
        {open ? <X /> : <Menu />}
      </button>
    </header>
  )
}

function Footer({ branding, social }) {
  return (
    <footer className="footer">
      <div className="footer-main">
        <Link className="brand footer-brand" to="/">
          {branding.societyLogoUrl && <img src={branding.societyLogoUrl} alt={`${branding.nameLine1} ${branding.nameLine2} logo`} />}
          <span><strong>{branding.nameLine1}</strong><small>{branding.nameLine2}</small></span>
        </Link>
        <p>{branding.footerTaglineLine1}<br />{branding.footerTaglineLine2}</p>
        <div className="footer-social">
          {social.instagramUrl && <a href={social.instagramUrl} target="_blank" rel="noreferrer"><Instagram size={17} /> {social.instagramHandle || 'Instagram'}</a>}
          {social.facebookUrl && <a href={social.facebookUrl} target="_blank" rel="noreferrer"><Facebook size={17} /> Facebook</a>}
          {social.linkedinUrl && <a href={social.linkedinUrl} target="_blank" rel="noreferrer"><Linkedin size={17} /> LinkedIn</a>}
          {social.youtubeUrl && <a href={social.youtubeUrl} target="_blank" rel="noreferrer"><Youtube size={17} /> YouTube</a>}
        </div>
      </div>
      <div className="footer-bottom">
        <span>© {new Date().getFullYear()} {branding.nameLine1} {branding.nameLine2}</span>
        <Link to="/">Back to home ↑</Link>
        <span>{branding.footerEstablishment}</span>
      </div>
    </footer>
  )
}

function PageHero({ eyebrow, title, description }) {
  return <section className="page-hero"><span className="eyebrow">{eyebrow}</span><h1>{title}</h1><p>{description}</p></section>
}

function SectionIntro({ kicker, title, text }) {
  return <div className="section-intro"><span className="eyebrow">{kicker}</span><h2>{title}</h2>{text && <p>{text}</p>}</div>
}

function ActivityState({ loading, error, retry, emptyText = 'There are no published activities to display yet.' }) {
  if (loading) return <p className="activity-state" role="status">Loading activities…</p>
  if (error) {
    return (
      <div className="activity-state" role="alert">
        <p>{error}</p>
        <button className="button button-red" type="button" onClick={retry}>Try again</button>
      </div>
    )
  }
  return <p className="activity-state">{emptyText}</p>
}

function PublicAnnouncements({ announcements }) {
  if (!announcements.length) return null

  return (
    <section className="home-announcements section-pad" aria-labelledby="announcements-heading">
      <div className="section-head-row">
        <SectionIntro kicker="From the society" title={<>Latest announcements.</>} text="Notices, updates, and opportunities from the MCS Community Service Society." />
      </div>
      <div className="announcement-grid">
        {announcements.map((item) => (
          <article className="public-announcement" key={item.id}>
            {item.image_url && (
              <div className="public-announcement-image" style={{ aspectRatio: (item.image_aspect_ratio || '4:3').replace(':', ' / ') }}>
                <img src={item.image_url} alt="" loading="lazy" />
              </div>
            )}
            <div className="public-announcement-copy">
              {item.published_at && <time dateTime={item.published_at}>{new Intl.DateTimeFormat('en-PK', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(item.published_at))}</time>}
              <h3>{item.title}</h3>
              <p>{item.body}</p>
              {item.action_label && item.action_url && (
                <a
                  className="announcement-action"
                  href={item.action_url}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {item.action_label}
                  <ArrowUpRight size={15} aria-hidden="true" />
                </a>
              )}
            </div>
          </article>
        ))}
      </div>
    </section>
  )
}

const DEFAULT_HOMEPAGE_SETTINGS = {
  eyebrow: 'A student-led welfare initiative · Est. 2022',
  titleLine1: 'Small acts.',
  titleEmphasis: 'Lasting',
  titleLine2: 'impact.',
  description: 'We bring people together to make compassion practical — supporting vulnerable communities through service, generosity, and collective action.',
  primaryCtaLabel: 'Explore our work',
  primaryCtaUrl: '/events',
  secondaryCtaLabel: 'Discover our story',
  secondaryCtaUrl: '/about',
  heroImageUrl: '/images/initiatives/clothing-drive-2026-3.jpg',
  heroImageAlt: 'MCS volunteers at the 2026 clothing drive',
  photoCaptionEyebrow: 'COMMUNITY IN ACTION · 2026',
  photoCaptionTitle: 'Giving, together.',
}

function HomeAction({ href, className, children }) {
  if (!href) return null
  if (href.startsWith('/') && !href.startsWith('//')) return <Link className={className} to={href}>{children}</Link>
  return <a className={className} href={href} target="_blank" rel="noopener noreferrer">{children}</a>
}

function Home({ activities, loading, error, retry, announcements = [], homepageSettings = DEFAULT_HOMEPAGE_SETTINGS, branding = DEFAULT_SITE_CONTENT.branding, about = DEFAULT_SITE_CONTENT.about }) {
  const settings = { ...DEFAULT_HOMEPAGE_SETTINGS, ...(homepageSettings || {}) }
  return (
    <>
      <section className="hero">
        <div className="hero-copy">
          <span className="eyebrow"><i /> {settings.eyebrow}</span>
          <h1>{settings.titleLine1}<br /><em>{settings.titleEmphasis}</em> {settings.titleLine2}</h1>
          <p>{settings.description}</p>
          <div className="hero-actions">
            <HomeAction className="button button-red" href={settings.primaryCtaUrl}>{settings.primaryCtaLabel} <ArrowRight size={17} /></HomeAction>
            <HomeAction className="text-link" href={settings.secondaryCtaUrl}>{settings.secondaryCtaLabel} <ArrowRight size={16} /></HomeAction>
          </div>
          <div className="hero-note"><span className="note-line" />For people. With purpose. Through service.</div>
        </div>
        <div className="hero-visual">
          <div className="hero-photo">
            <img src={settings.heroImageUrl} alt={settings.heroImageAlt} />
            <div className="photo-caption"><span>{settings.photoCaptionEyebrow}</span><strong>{settings.photoCaptionTitle}</strong></div>
          </div>
          <div className="hero-stamp"><HeartHandshake size={25} /><span>Khidmat-e-Khalq</span></div>
          <div className="hero-side-label">MCS · COMMUNITY SERVICE SOCIETY</div>
        </div>
      </section>

      <PublicAnnouncements announcements={announcements} />

      <section className="home-intro section-pad">
        <div className="home-intro-mark">
          {branding.universityLogoUrl && <img src={branding.universityLogoUrl} alt="University logo" />}
          <span>{branding.universityCaption}</span>
        </div>
        <div>
          <SectionIntro kicker={about.homeIntroEyebrow} title={about.homeIntroTitle} text={about.historyText || society.history} />
          <Link className="inline-more" to="/about">{about.homeIntroLinkLabel} <ArrowRight size={16} /></Link>
        </div>
      </section>

      <section className="home-events section-pad">
        <div className="section-head-row">
          <SectionIntro kicker="Events & initiatives" title={<>A record of showing up.</>} text="Explore the society's drives, outreach initiatives, seminars, ceremonies, and shared moments." />
          <Link className="inline-more" to="/events">Explore all activities <ArrowRight size={16} /></Link>
        </div>
        {loading || error ? (
          <ActivityState loading={loading} error={error} retry={retry} />
        ) : activities.length ? (
          <div className="event-grid">{activities.slice(0, 3).map(event => <EventCard key={event.id} event={event} />)}</div>
        ) : (
          <ActivityState emptyText="Our activities will appear here once they are published." />
        )}
      </section>
      <JoinBand />
    </>
  )
}

function About({ about, branding }) {
  return (
    <>
      <PageHero eyebrow={about.heroEyebrow} title={about.heroTitle} description={about.heroDescription} />
      <section className="about-page section-pad">
        <div className="about-logo-panel">{branding.universityLogoUrl && <img src={branding.universityLogoUrl} alt="University" />}<span>ESTABLISHED 2022</span></div>
        <div>
          <SectionIntro kicker={about.historyEyebrow} title={about.historyTitle} text={about.historyText || society.history} />
          <div className="mission-card"><span className="mission-icon"><HandHeart size={22} /></span><div><span className="eyebrow">Our mission</span><p>{about.mission || society.mission}</p></div></div>
        </div>
      </section>
      <section className="values-band">
        <SectionIntro kicker={about.valuesEyebrow} title={about.valuesTitle} text={about.valuesDescription} />
        <div className="value-grid">
          <div><HeartHandshake /><h3>{about.value1Title}</h3><p>{about.value1Description}</p></div>
          <div><Users /><h3>{about.value2Title}</h3><p>{about.value2Description}</p></div>
          <div><HandHeart /><h3>{about.value3Title}</h3><p>{about.value3Description}</p></div>
        </div>
      </section>
    </>
  )
}

function EventCard({ event }) {
  return (
    <article className="event-card">
      <Link to={`/events/${event.id}`} className="event-image" style={event.images?.[0] ? { aspectRatio: (event.imageSettings?.[event.images[0]] || event.coverImageAspectRatio || '4:3').replace(':', ' / '), height: 'auto' } : undefined}>
        {event.images?.[0] ? <img src={event.images[0]} alt={event.title} loading="lazy" decoding="async" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <div className="empty-photo">Photo coming soon</div>}
        {event.date && <span>{event.date}</span>}
      </Link>
      <div className="event-card-copy">
        <span className="eyebrow">{event.location || 'MCS Community Service Society'}</span>
        <h3>{event.title}</h3>
        <p>{event.summary || event.description}</p>
        <Link to={`/events/${event.id}`} className="inline-more">View activity <ArrowRight size={15} /></Link>
      </div>
    </article>
  )
}

function EventsPage({ activities, loading, error, retry }) {
  return (
    <>
      <PageHero eyebrow="Events & initiatives" title={<>Moments that make<br /><em>the mission visible.</em></>} description="A combined archive of the society's events, relief drives, outreach initiatives, and community activities." />
      <section className="section-pad page-content">
        {loading || error ? (
          <ActivityState loading={loading} error={error} retry={retry} />
        ) : activities.length ? (
          <div className="event-grid">{activities.map(event => <EventCard key={event.id} event={event} />)}</div>
        ) : (
          <ActivityState emptyText="There are no published activities yet. Please check back soon." />
        )}
      </section>
    </>
  )
}

function EventDetail({ activities, loading, error, retry }) {
  const { id } = useParams()
  const event = activities.find(item => item.id === id)

  if (loading || error) {
    return <section className="section-pad page-content"><ActivityState loading={loading} error={error} retry={retry} /></section>
  }

  if (!event) return <NotFound />

  const eyebrow = [event.date, event.location].filter(Boolean).join(' · ') || 'Events & initiatives'

  return (
    <>
      <PageHero eyebrow={eyebrow} title={event.title} description={event.description || event.summary || 'An activity by the MCS Community Service Society.'} />
      <section className="section-pad">
        <div className="detail-gallery event-detail-gallery">
          {event.images?.length ? event.images.map(src => <img key={src} src={src} loading="lazy" decoding="async" alt={`${event.title} photograph`} style={{ aspectRatio: (event.imageSettings?.[src] || (src === event.images[0] ? event.coverImageAspectRatio : '4:3')).replace(':', ' / '), height: 'auto', objectFit: 'cover' }} />) : <div className="empty-photo">Photographs for this activity will be added here.</div>}
        </div>
        <Link className="inline-more" to="/events">← Back to events & initiatives</Link>
      </section>
    </>
  )
}

function PersonCard({ person, index, featured = false }) {
  return (
    <article className={featured ? 'person-card person-card-featured' : 'person-card'}>
      <div className="person-photo" style={person.image_url ? { aspectRatio: (person.image_aspect_ratio || '3:4').replace(':', ' / '), height: 'auto' } : undefined}>
        {person.image_url ? (
          <img src={person.image_url} alt={person.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} loading="lazy" />
        ) : (
          <div className="photo-placeholder"><Users size={30} /><span>PHOTO</span></div>
        )}
        <span className="person-index">{String(index + 1).padStart(2, '0')}</span>
      </div>
      <div className="person-details"><span className="person-role">{person.position || ""}</span><h3>{person.name}</h3>{person.bio && <p>{person.bio}</p>}</div>
    </article>
  )
}

function TeamRow({ title, people, startIndex = 0 }) {
  if (!people.length) return null
  return (
    <section className="team-group">
      <div className="team-group-heading"><span className="eyebrow">Executive committee</span><h2>{title}</h2></div>
      <div className="team-row">{people.map((person, index) => <PersonCard key={person.id} person={person} index={startIndex + index} />)}</div>
    </section>
  )
}

function Team() {
  const [members, setMembers] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let mounted = true
    async function loadTeam() {
      if (!supabase) {
        if (mounted) { setError('The team directory is temporarily unavailable.'); setLoading(false) }
        return
      }
      const { data, error: fetchError } = await supabase
        .from('team_members')
        .select('id, name, position, bio, image_url, image_aspect_ratio, sort_order')
        .eq('is_active', true)
        .order('sort_order', { ascending: true })
        .order('created_at', { ascending: true })
      if (!mounted) return
      if (fetchError) setError('We could not load the team directory. Please try again later.')
      else setMembers(data || [])
      setLoading(false)
    }
    loadTeam()
    return () => { mounted = false }
  }, [])

  const safePos = person => (person.position || '').trim().toLowerCase()
  const president = members.filter(person => safePos(person) === 'president')
  const vicePresidents = members.filter(person => safePos(person) === 'vice president')
  const generalSecretaries = members.filter(person => safePos(person) === 'general secretary')
  const jointSecretaries = members.filter(person => safePos(person).startsWith('joint secretary'))
  const eventSecretaries = members.filter(person => safePos(person) === 'secretary events')
  const mediaSecretaries = members.filter(person => safePos(person).includes('media'))
  const financeSecretaries = members.filter(person => safePos(person) === 'secretary finance')
  const groupedIds = new Set([...president, ...vicePresidents, ...generalSecretaries, ...jointSecretaries, ...eventSecretaries, ...mediaSecretaries, ...financeSecretaries].map(person => person.id))
  const otherMembers = members.filter(person => !groupedIds.has(person.id))
  const indexOf = person => members.findIndex(member => member.id === person?.id)

  return (
    <>
      <PageHero eyebrow="The people behind the purpose" title={<>A community built<br /><em>by people who care.</em></>} description="Meet the Main Panel of the MCS Community Service Society for the 2026–27 session." />
      <section className="section-pad page-content team-page">
        <div className="main-panel-label"><span className="eyebrow">2026–27 session</span><h2>Main Panel</h2><p>The elected office-bearers and appointed secretaries leading the society's work.</p></div>
        {loading ? <div className="activity-state" role="status">Loading team members…</div> : error ? <div className="activity-state" role="alert">{error}</div> : members.length === 0 ? <div className="activity-state">The team directory will be updated soon.</div> : <>
          <div className="president-feature">{president.map(person => <PersonCard key={person.id} person={person} index={indexOf(person)} featured />)}</div>
          <TeamRow title="Vice Presidents" people={vicePresidents} startIndex={indexOf(vicePresidents[0])} />
          <TeamRow title="General Secretaries" people={generalSecretaries} startIndex={indexOf(generalSecretaries[0])} />
          <TeamRow title="Joint Secretaries" people={jointSecretaries} startIndex={indexOf(jointSecretaries[0])} />
          <TeamRow title="Secretary Events" people={eventSecretaries} startIndex={indexOf(eventSecretaries[0])} />
          <TeamRow title="Secretary Media" people={mediaSecretaries} startIndex={indexOf(mediaSecretaries[0])} />
          <TeamRow title="Secretary Finance" people={financeSecretaries} startIndex={indexOf(financeSecretaries[0])} />
          <TeamRow title="Other Office-Bearers" people={otherMembers} startIndex={indexOf(otherMembers[0])} />
        </>}
      </section>
    </>
  )
}

function Gallery({ activities, loading, error, retry }) {
  const { items: managedItems, loading: galleryLoading, error: galleryError, retry: retryGallery } = usePublishedGallery()
  const eventImages = activities.flatMap(event => event.images.map(src => ({
    src,
    title: event.title,
    description: '',
    category: 'Events & initiatives',
    ratio: event.imageSettings?.[src] || (src === event.images[0] ? event.coverImageAspectRatio : '4:3'),
    source: 'event',
  })))
  const standaloneImages = managedItems.map(item => ({
    src: item.image_url,
    title: item.title || item.category || 'MCS Community Service Society',
    description: item.description || '',
    category: item.category || 'Gallery',
    ratio: '4:3',
    source: 'gallery',
  }))
  // A URL is displayed only once even if it is also attached to an event.
  const uniqueImages = [...new Map([...eventImages, ...standaloneImages].map(item => [item.src, item])).values()]
  const isLoading = loading || galleryLoading
  const loadError = error || galleryError

  return (
    <>
      <PageHero eyebrow="Photo archive" title={<>Service, seen<br /><em>through our moments.</em></>} description="A selection of photographs from the society's initiatives, events, and community activities." />
      <section className="section-pad page-content">
        {isLoading || loadError ? (
          <ActivityState loading={isLoading} error={loadError} retry={() => { retry(); retryGallery(); }} />
        ) : uniqueImages.length ? (
          <div className="gallery-grid">{uniqueImages.map(item => <figure key={item.src}><img loading="lazy" decoding="async" src={item.src} alt={item.title} style={{ aspectRatio: item.ratio.replace(':', ' / '), height: 'auto', objectFit: 'cover' }} /><figcaption>{item.title}{item.description ? ` — ${item.description}` : ''}</figcaption></figure>)}</div>
        ) : (
          <ActivityState emptyText="There are no published photographs yet." />
        )}
      </section>
    </>
  )
}
function GetInvolved({ contact, social }) {
  const presidentPhoneLink = contact.presidentPhone ? `tel:${contact.presidentPhone.replace(/[^+0-9]/g, '')}` : null
  const secretaryPhoneLink = contact.generalSecretaryPhone ? `tel:${contact.generalSecretaryPhone.replace(/[^+0-9]/g, '')}` : null

  return (
    <>
      <PageHero eyebrow={contact.heroEyebrow} title={contact.heroTitle} description={contact.heroDescription} />
      <section className="section-pad volunteer-page">
        <div className="volunteer-intro">
          <SectionIntro kicker={contact.introEyebrow} title={contact.introTitle} text={contact.introDescription} />
          {social.instagramUrl && <a className="button button-red" href={social.instagramUrl} target="_blank" rel="noreferrer"><Instagram size={17} /> {social.instagramHandle || 'Instagram'} <ArrowUpRight size={16} /></a>}
        </div>
        <div className="contact-card-grid">
          <article className="contact-card"><span className="eyebrow">Contact the President</span><h3>{contact.presidentName}</h3>{contact.presidentPhone && <a href={presidentPhoneLink}>{contact.presidentPhone}</a>}</article>
          <article className="contact-card"><span className="eyebrow">Contact the General Secretary</span><h3>{contact.generalSecretaryName}</h3>{contact.generalSecretaryPhone && <a href={secretaryPhoneLink}>{contact.generalSecretaryPhone}</a>}</article>
          {(contact.publicEmail || contact.publicAddress) && <article className="contact-card"><span className="eyebrow">General enquiries</span>{contact.publicEmail && <a href={`mailto:${contact.publicEmail}`}>{contact.publicEmail}</a>}{contact.publicAddress && <p>{contact.publicAddress}</p>}</article>}
        </div>
      </section>
    </>
  )
}

function JoinBand() {
  return (
    <section className="join-section">
      <div className="join-pattern" />
      <div className="join-content">
        <span className="eyebrow">Be part of something meaningful</span>
        <h2>Good grows when<br /><em>we grow it together.</em></h2>
        <p>Volunteer, contribute, collaborate, or simply learn more about what we do.</p>
        <Link className="button button-white" to="/get-involved">Get involved <ArrowUpRight size={17} /></Link>
      </div>
      <div className="join-seal"><HeartHandshake size={56} /><span>GIVE · SERVE · GROW</span></div>
    </section>
  )
}

function NotFound() {
  return <PageHero eyebrow="404" title="Page not found" description="The page you're looking for doesn't exist or may have moved." />
}

const DEFAULT_SITE_CONTENT = {
  about: { heroEyebrow: 'Our story', heroTitle: 'Rooted in service. Driven by compassion.', heroDescription: 'A student-led welfare initiative bringing the MCS community together through practical acts of care.', historyEyebrow: 'Our beginnings', historyTitle: 'A society built around service.', historyText: '', mission: '', homeIntroEyebrow: 'Who we are', homeIntroTitle: 'Service is not a moment. It is a commitment.', homeIntroLinkLabel: 'More about the society', valuesEyebrow: 'Our approach', valuesTitle: 'Compassion, made practical.', valuesDescription: 'We focus on responding to real needs with thoughtful, collective action.', value1Title: 'Human dignity', value1Description: 'Supporting people with care, respect, and consideration.', value2Title: 'Collective effort', value2Description: 'Bringing students and the wider community together.', value3Title: 'Meaningful service', value3Description: 'Turning good intentions into practical assistance.' },
  contact: { heroEyebrow: 'Be part of something meaningful', heroTitle: 'Good grows when we grow it together.', heroDescription: 'Interested in volunteering, contributing, or collaborating? Get in touch with the MCS Community Service Society.', introEyebrow: 'Volunteer with us', introTitle: 'Your time can make a difference.', introDescription: 'Follow our social media for announcements and opportunities, or contact the society\'s representatives for volunteer enquiries.', publicEmail: '', publicAddress: '', presidentName: 'Omer Nadeem', presidentPhone: '', generalSecretaryName: 'Hanya Yousaf', generalSecretaryPhone: '' },
  social: { instagramUrl: 'https://www.instagram.com/mcscommunityservice/', instagramHandle: '@mcscommunityservice', facebookUrl: '', linkedinUrl: '', youtubeUrl: '' },
  branding: { nameLine1: 'MCS COMMUNITY', nameLine2: 'SERVICE SOCIETY', societyLogoUrl: '/images/branding/society-logo.webp', universityLogoUrl: '/images/branding/university-logo.webp', footerTaglineLine1: 'For people. With purpose.', footerTaglineLine2: 'Through service.', footerEstablishment: 'EST. 2022 · MCS', universityCaption: 'MILITARY COLLEGE OF SIGNALS · RAWALPINDI' },
}

function AppShell() {
  const { pathname } = useLocation()
  const { events: activities, loading, error, retry } = usePublishedEvents()
  const { announcements } = usePublishedAnnouncements()
  const [homepageSettings, setHomepageSettings] = useState(DEFAULT_HOMEPAGE_SETTINGS)
  const [siteContent, setSiteContent] = useState(DEFAULT_SITE_CONTENT)

  useEffect(() => {
    let mounted = true
    async function loadHomepageSettings() {
      if (!supabase) return
      const { data, error: settingsError } = await supabase
        .from('site_settings')
        .select('key,value')
        .in('key', ['homepage', 'site_content'])
        .eq('is_public', true)
      if (!mounted) return
      if (settingsError) {
        console.warn('Could not load public website settings; using built-in defaults:', settingsError.message)
        return
      }
      const records = Object.fromEntries((data || []).map(row => [row.key, row.value || {}]))
      if (records.homepage && typeof records.homepage === 'object' && !Array.isArray(records.homepage)) {
        setHomepageSettings({ ...DEFAULT_HOMEPAGE_SETTINGS, ...records.homepage })
      }
      const saved = records.site_content || {}
      setSiteContent({
        about: { ...DEFAULT_SITE_CONTENT.about, ...(saved.about || {}) },
        contact: { ...DEFAULT_SITE_CONTENT.contact, ...(saved.contact || {}) },
        social: { ...DEFAULT_SITE_CONTENT.social, ...(saved.social || {}) },
        branding: { ...DEFAULT_SITE_CONTENT.branding, ...(saved.branding || {}) },
      })
    }
    loadHomepageSettings()
    return () => { mounted = false }
  }, [])

  // Reset the scroll position whenever the user navigates to a new page.
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])

  return (
    <>
      <Header branding={siteContent.branding} />
      <main>
        <Routes>
          <Route path="/" element={<Home activities={activities} loading={loading} error={error} retry={retry} announcements={announcements} homepageSettings={homepageSettings} branding={siteContent.branding} about={siteContent.about} />} />
          <Route path="/about" element={<About about={siteContent.about} branding={siteContent.branding} />} />
          <Route path="/events" element={<EventsPage activities={activities} loading={loading} error={error} retry={retry} />} />
          <Route path="/events/:id" element={<EventDetail activities={activities} loading={loading} error={error} retry={retry} />} />
          <Route path="/team" element={<Team />} />
          <Route path="/gallery" element={<Gallery activities={activities} loading={loading} error={error} retry={retry} />} />
          <Route path="/get-involved" element={<GetInvolved contact={siteContent.contact} social={siteContent.social} />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
      <Footer branding={siteContent.branding} social={siteContent.social} />
    </>
  )
}

function AdminLoading() {
  return <div className="activity-state" role="status">Loading admin dashboard…</div>
}

export default function App() {
  return (
    <Routes>
      <Route path="/admin" element={<Suspense fallback={<AdminLoading />}><Admin /></Suspense>} />
      <Route path="/*" element={<AppShell />} />
    </Routes>
  )
}
