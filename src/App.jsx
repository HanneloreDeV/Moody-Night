import { useCallback, useMemo } from 'react';
import Header from './components/Header.jsx';
import Hero, { HeroBackdrop } from './components/Hero.jsx';
import { CardPreview } from './components/MoodRow.jsx';
import HomeRows from './components/HomeRows.jsx';
import BrowseView from './components/BrowseView.jsx';
import SavedView from './components/SavedView.jsx';
import WatchTogether from './components/WatchTogether.jsx';
import DetailPage from './components/DetailPage.jsx';
import Toast from './components/Toast.jsx';
import Onboarding from './components/modals/Onboarding.jsx';
import ProfilePanel from './components/modals/ProfilePanel.jsx';
import { MOOD_BY_ID } from './lib/moods.js';
import { dayKey } from './lib/recommend.js';
import { stremioAppUrl } from './lib/format.js';
import { useBrowseFilters } from './hooks/useBrowseFilters.js';
import { useToast } from './hooks/useToast.js';
import { useCast } from './hooks/useCast.js';
import { useCatalog } from './hooks/useCatalog.js';
import { useProfile } from './hooks/useProfile.js';
import { useStremio } from './hooks/useStremio.js';
import { useNavigation } from './hooks/useNavigation.js';
import { useDetailData } from './hooks/useDetailData.js';
import { useNow } from './hooks/useNow.js';
import { usePicks } from './hooks/usePicks.js';

export default function App({ mode = 'web' }) {
  const isTv = mode === 'tv';

  const { toast, showToast, hideToast, runToastAction } = useToast();
  const { catalog, catalogRef, catalogError } = useCatalog();
  const {
    profile,
    setProfile,
    recordOpen,
    recordDismiss,
    undoDismiss,
    completeOnboarding,
    setFavoriteGenres,
    clearHistory: clearProfileHistory,
    clearDismissed: clearDismissedTitles,
    toggleHiddenMood,
  } = useProfile();
  const {
    view,
    page,
    setView,
    navigate,
    detail,
    detailTarget,
    openDetail,
    closeDetail,
    preview,
    showPreview,
    hidePreview,
    showProfile,
    openProfile,
    closeProfile,
  } = useNavigation({ isTv });
  const browse = useBrowseFilters(view);
  const { cast, castReceiverRef } = useCast({ isTv, view, setView, showToast });
  const { stremio, stremioBusy, stremioError, syncStremio, signInStremio, signOutStremio, rateTitle, saveTitle, watchedTitle, refreshTitleState } = useStremio({
    setProfile,
    catalogRef,
    showToast,
  });

  const now = useNow();
  const hour = now.getHours();
  const dateKey = dayKey(now);
  const pickDate = useMemo(() => {
    const [year, month, day] = dateKey.split('-').map(Number);
    return new Date(year, month - 1, day, 12);
  }, [dateKey]);

  const {
    featuredMood,
    typeFilter,
    isBrowse,
    featured,
    continueWatching,
    savedTitles,
    savedFeatured,
    rows,
    browseTitles,
    visibleTitles,
    browseMoodFor,
    similarTitles,
    seenSimilarTitles,
    watchedTitles,
  } = usePicks({ catalog, profile, view, browse, hour, pickDate, isTv, detail });

  const sendOpenToSender = useCallback((meta) => {
    if (!isTv || !castReceiverRef.current) return false;
    return castReceiverRef.current({
      type: 'open-stremio',
      id: meta.id,
      name: meta.name,
      url: stremioAppUrl(meta),
    });
  }, [isTv, castReceiverRef]);

  const openTitle = useCallback((meta, moodId, source) => {
    recordOpen(meta, moodId);
    const sent = sendOpenToSender(meta);
    if (sent && source !== 'detail') {
      showToast(`Sent to your phone. Open “${meta.name}” in Stremio there.`);
    }
    return sent;
  }, [recordOpen, sendOpenToSender, showToast]);

  const playFromDetail = useCallback((event) => {
    const meta = detail?.meta;
    if (!meta) return;
    recordOpen(meta, detail.mood?.id);
    if (sendOpenToSender(meta)) {
      event?.preventDefault?.();
      closeDetail();
      showToast(`Sent to your phone. Open “${meta.name}” in Stremio there.`);
    }
  }, [detail, recordOpen, sendOpenToSender, closeDetail, showToast]);

  const openCard = useCallback((meta, moodId) => {
    hidePreview();
    openDetail({ meta, mood: MOOD_BY_ID[moodId] || featuredMood });
  }, [hidePreview, openDetail, featuredMood]);

  useDetailData({ detailTarget, detail, catalog, profile, featuredMood, openDetail, stremio, refreshTitleState });

  const dismissTitle = useCallback((meta) => {
    recordDismiss(meta);
    closeDetail();
    showToast({
      message: `Not for me. We won't show “${meta.name}” again.`,
      action: {
        label: 'Undo',
        onClick: () => undoDismiss(meta.id),
      },
    });
  }, [recordDismiss, closeDetail, undoDismiss, showToast]);

  const finishOnboarding = useCallback((genres) => {
    completeOnboarding(genres);
    showToast(genres.length
      ? 'All set. Your picks are tuned to your favourite genres.'
      : 'You can add favourite genres any time in Tune my picks.');
  }, [completeOnboarding, showToast]);

  const saveFavourites = useCallback((genres) => {
    setFavoriteGenres(genres);
    closeProfile();
    showToast('Favourite genres saved. Your rows will update.');
  }, [setFavoriteGenres, closeProfile, showToast]);

  const clearLearning = useCallback(() => {
    clearProfileHistory();
    showToast('History cleared on this device.');
  }, [clearProfileHistory, showToast]);

  const featuredForView = page === 'saved' ? savedFeatured : featured;
  const hasHero = page !== 'together' && (page !== 'saved' || Boolean(savedFeatured));

  return (
    <div className={`app${isTv ? ' tv-mode' : ''}`}>
      <div className="grain" aria-hidden="true" />

      {hasHero && <HeroBackdrop featured={detail ? { meta: detail.meta } : featuredForView} />}

      <div className="shell">
        <Header view={view} onNavigate={navigate} onTune={openProfile} cast={cast} />

        {detail && (
          <DetailPage
            key={detail.meta.id}
            detail={detail}
            similar={similarTitles}
            seenSimilar={seenSimilarTitles}
            onBack={closeDetail}
            onOpenCard={openCard}
            onPreview={showPreview}
            onPreviewEnd={hidePreview}
            onDismiss={(meta) => {
              if (profile.dismissed?.[meta.id]) {
                undoDismiss(meta.id);
                showToast({ message: `We'll show “${meta.name}” again.` });
                return;
              }
              dismissTitle(meta);
            }}
            dismissedStatus={Boolean(profile.dismissed?.[detail.meta.id])}
            onPlay={playFromDetail}
            likeStatus={profile.likes?.[detail.meta.id]?.status || null}
            onRate={(status) => rateTitle(detail.meta, status, profile.likes?.[detail.meta.id]?.status || null)}
            savedStatus={Boolean(profile.saved?.[detail.meta.id])}
            onSave={(saved) => saveTitle(detail.meta, saved, Boolean(profile.saved?.[detail.meta.id]))}
            watchedStatus={Boolean(profile.opened?.[detail.meta.id]?.watched)}
            onWatched={(watched) => watchedTitle(detail.meta, watched, Boolean(profile.opened?.[detail.meta.id]?.watched))}
            stremioConnected={Boolean(stremio)}
            isTv={isTv}
          />
        )}

        {!detail && page !== 'detail' && page !== 'together' && (
          <main className="home-main">
            {hasHero && (
              <Hero
                featured={featuredForView}
                mood={featuredForView?.mood || featuredMood}
                onMore={openDetail}
                onDismiss={dismissTitle}
                onOpen={openTitle}
                onTune={page === 'rows' ? openProfile : undefined}
                isTv={isTv}
              />
            )}

            {page === 'saved' && (
              <SavedView
                titles={savedTitles}
                watchedTitles={watchedTitles}
                onOpen={openCard}
                onPreview={showPreview}
                onPreviewEnd={hidePreview}
                onTune={openProfile}
                stremioConnected={Boolean(stremio)}
              />
            )}
            {page === 'browse' && (
              <BrowseView
                type={typeFilter}
                filters={browse}
                titles={browseTitles}
                visibleTitles={visibleTitles}
                moodFor={browseMoodFor}
                onOpen={openCard}
                onPreview={showPreview}
                onPreviewEnd={hidePreview}
              />
            )}
            {page === 'rows' && (
              <HomeRows
                rows={rows}
                continueWatching={continueWatching}
                savedTitles={savedTitles}
                onOpen={openCard}
                onPreview={showPreview}
                onPreviewEnd={hidePreview}
                onTune={openProfile}
              />
            )}
          </main>
        )}

        {!detail && page === 'together' && (
          <WatchTogether
            titles={catalog}
            profile={profile}
            initialMoodId={featuredMood.id}
            onOpen={openCard}
            onPreview={showPreview}
            onPreviewEnd={hidePreview}
            isTv={isTv}
          />
        )}

        {!isTv && (
          <footer className="site-footer">
            <span>Titles, ratings and artwork come from Stremio's Cinemeta catalog.</span>
          </footer>
        )}
      </div>

      {!profile.onboarded && <Onboarding onDone={finishOnboarding} />}

      {profile.onboarded && showProfile && (
        <ProfilePanel
          profile={profile}
          onClose={closeProfile}
          onSaveFavourites={saveFavourites}
          onClearHistory={clearLearning}
          onClearDismissed={() => { clearDismissedTitles(); showToast('Not for me list cleared.'); }}
          hour={hour}
          onToggleHiddenMood={toggleHiddenMood}
          stremio={{
            session: stremio,
            busy: stremioBusy,
            error: stremioError,
            onLogin: signInStremio,
            onLogout: signOutStremio,
            onSync: () => syncStremio(stremio),
          }}
        />
      )}

      {preview && profile.onboarded && !showProfile && <CardPreview meta={preview.meta} />}

      {toast && <Toast toast={toast} onAction={runToastAction} onClose={hideToast} />}

      {catalogError && !cast?.connected && !isTv && (
        <span className="sr-only" role="status">Stremio refresh did not finish. Using saved titles.</span>
      )}
    </div>
  );
}
