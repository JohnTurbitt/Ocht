import { Composition } from "remotion";
import { InstagramReveal, INSTAGRAM_REVEAL_DURATION_IN_FRAMES } from "./InstagramReveal";
import { OchtDemo, TOTAL_DURATION_IN_FRAMES } from "./OchtDemo";
import { RecordReveal, RECORD_REVEAL_DURATION_IN_FRAMES } from "./RecordReveal";
import { SneakPeekVideo } from "./SneakPeekVideo";
import { PatchesTainReel, PATCHES_TAIN_REEL_FRAMES } from "./patchesTain/PatchesTainReel";
import { PatchesTainCarousel, CAROUSEL_SLIDES } from "./patchesTain/PatchesTainCarousel";
import { CampaignPosts, CAMPAIGN_POST_COUNT } from "./patchesTain/CampaignPosts";
import { SNEAK_PEEK_TOTAL_DURATION_IN_FRAMES } from "./sneakPeekBeats";

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="OchtDemo"
        component={OchtDemo}
        durationInFrames={TOTAL_DURATION_IN_FRAMES}
        fps={30}
        width={1920}
        height={1080}
      />
      <Composition
        id="InstagramReveal"
        component={InstagramReveal}
        durationInFrames={INSTAGRAM_REVEAL_DURATION_IN_FRAMES}
        fps={30}
        width={1080}
        height={1080}
      />
      <Composition
        id="RecordReveal"
        component={RecordReveal}
        durationInFrames={RECORD_REVEAL_DURATION_IN_FRAMES}
        fps={30}
        width={1080}
        height={1920}
      />
      <Composition
        id="InstagramSneakPeekVertical"
        component={SneakPeekVideo}
        durationInFrames={SNEAK_PEEK_TOTAL_DURATION_IN_FRAMES}
        fps={30}
        width={1080}
        height={1920}
      />
      <Composition
        id="InstagramSneakPeekSquare"
        component={SneakPeekVideo}
        durationInFrames={SNEAK_PEEK_TOTAL_DURATION_IN_FRAMES}
        fps={30}
        width={1080}
        height={1080}
      />
      <Composition
        id="PatchesTainVertical"
        component={PatchesTainReel}
        durationInFrames={PATCHES_TAIN_REEL_FRAMES}
        fps={30}
        width={1080}
        height={1920}
      />
      <Composition
        id="PatchesTainSquare"
        component={PatchesTainReel}
        durationInFrames={PATCHES_TAIN_REEL_FRAMES}
        fps={30}
        width={1080}
        height={1080}
      />
      <Composition
        id="PatchesTainCarousel"
        component={PatchesTainCarousel}
        durationInFrames={CAROUSEL_SLIDES}
        fps={30}
        width={1080}
        height={1350}
      />
      <Composition
        id="CampaignPostsPatchesTain"
        component={CampaignPosts}
        durationInFrames={CAMPAIGN_POST_COUNT}
        fps={30}
        width={1080}
        height={1350}
      />
    </>
  );
};
