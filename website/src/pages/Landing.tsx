import { useNavigate } from "react-router-dom";
import { Gift, Star } from "lucide-react";
import christmasHero from "@/assets/christmas-hero.jpg";
import { TEXT, show } from "@/lib/text";
import { StarryBackground } from "@/components/StarryBackground";
import { ParticleButton } from "@/components/ParticleButton";
import { STAR_CONFIG } from "@/lib/config";

const Landing = () => {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen relative overflow-hidden">
      {/* Skip to main content link for accessibility */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-50 focus:bg-primary focus:text-primary-foreground focus:px-4 focus:py-2 focus:rounded-md"
      >
        {TEXT.APP.SKIP_TO_CONTENT}
      </a>

      {/* Background Image with Overlay */}
      <div
        className="absolute inset-0 bg-cover bg-center"
        style={{
          backgroundImage: `url(${christmasHero})`,
          filter: "brightness(0.7)",
        }}
        role="img"
        aria-label={TEXT.LANDING.HERO_DESCRIPTION}
      />

      {/* Sparkle Effects - Magic Stars (decorative) */}
      <StarryBackground starCount={STAR_CONFIG.LANDING_STAR_COUNT} aria-hidden="true" />

      {/* Main Content */}
      <main
        id="main-content"
        className="relative z-10 flex flex-col items-center justify-center min-h-screen px-4 sm:px-6 lg:px-8 text-center"
        role="main"
        aria-label={TEXT.ACCESSIBILITY.MAIN_CONTENT}
      >
        <div className="animate-fade-in space-y-6 sm:space-y-8 max-w-2xl w-full">
          {/* Icon (decorative) */}
          <div className="flex justify-center" aria-hidden="true">
            <div className="relative">
              <Gift
                className="w-16 h-16 sm:w-20 sm:h-20 md:w-24 md:h-24 text-primary drop-shadow-2xl"
                aria-hidden="true"
              />
              <Star
                className="w-8 h-8 sm:w-10 sm:h-10 absolute -top-2 -right-2 text-accent fill-accent animate-pulse drop-shadow-glow"
                aria-hidden="true"
              />
            </div>
          </div>

          {/* Title */}
          <header className="space-y-4">
            <h1 className="text-4xl sm:text-5xl md:text-6xl lg:text-7xl font-bold text-christmas-snow drop-shadow-2xl px-4">
              {show(TEXT.LANDING.TITLE)}
            </h1>
            <p className="sr-only">{TEXT.LANDING.HERO_DESCRIPTION}</p>
          </header>

          {/* CTA Button */}
          <nav className="pt-4 sm:pt-8" aria-label={TEXT.ACCESSIBILITY.MAIN_NAVIGATION}>
            <ParticleButton
              onClick={() => navigate("/auth")}
              variant="hero"
              size="xl"
              className="animate-slide-in w-full sm:w-auto"
              aria-label={`${TEXT.LANDING.BUTTON_ENTER} - ${TEXT.LANDING.HERO_DESCRIPTION}`}
            >
              {show(TEXT.LANDING.BUTTON_ENTER)}
            </ParticleButton>
          </nav>
        </div>
      </main>
    </div>
  );
};

export default Landing;
