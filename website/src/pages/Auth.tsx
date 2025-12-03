import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { Gift, UserPlus, LogIn, Lock } from "lucide-react";
import christmasHero from "@/assets/christmas-hero.jpg";
import { TEXT, show } from "@/lib/text";
import { normalizeUserName, areNamesEqual } from "@/lib/utils/normalize";
import { VALID_PASSWORDS, SECURITY_CONFIG, STAR_CONFIG } from "@/lib/config";
import { StarryBackground } from "@/components/StarryBackground";

// Dummy data - usuarios existentes
const EXISTING_USERS = [
  "María García",
  "Juan Pérez",
  "Ana Martínez",
  "Carlos López",
  "Sofia Rodríguez"
];

const Auth = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [newUserName, setNewUserName] = useState("");
  const [newUserPassword, setNewUserPassword] = useState("");
  const [selectedUser, setSelectedUser] = useState("");
  const [existingUserPassword, setExistingUserPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isLocked, setIsLocked] = useState(false);
  const [remainingTime, setRemainingTime] = useState(0);

  // Inicializar localStorage y verificar estado de bloqueo
  useEffect(() => {
    // Inicializar variables si no existen
    if (localStorage.getItem("locked") === null) {
      localStorage.setItem("locked", "false");
    }
    if (localStorage.getItem("attempts") === null) {
      localStorage.setItem("attempts", "0");
    }

    // Verificar si está bloqueado
    const locked = localStorage.getItem("locked") === "true";
    const lockTime = localStorage.getItem("lockTime");

    if (locked && lockTime) {
      const timePassed = Date.now() - parseInt(lockTime);
      const timeRemaining = SECURITY_CONFIG.LOCKOUT_DURATION_MS - timePassed;

      if (timeRemaining > 0) {
        setIsLocked(true);
        setRemainingTime(Math.ceil(timeRemaining / 1000));
      } else {
        // Timeout pasado, desbloquear
        localStorage.setItem("locked", "false");
        localStorage.setItem("attempts", "0");
        setIsLocked(false);
      }
    }
  }, []);

  // Timer para actualizar el tiempo restante
  useEffect(() => {
    if (!isLocked) return;

    const interval = setInterval(() => {
      const lockTime = localStorage.getItem("lockTime");
      if (lockTime) {
        const timePassed = Date.now() - parseInt(lockTime);
        const timeRemaining = SECURITY_CONFIG.LOCKOUT_DURATION_MS - timePassed;

        if (timeRemaining <= 0) {
          localStorage.setItem("locked", "false");
          localStorage.setItem("attempts", "0");
          setIsLocked(false);
          setRemainingTime(0);
        } else {
          setRemainingTime(Math.ceil(timeRemaining / 1000));
        }
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [isLocked]);

  const validatePassword = (password: string): boolean => {
    // Verificar si está bloqueado
    const locked = localStorage.getItem("locked") === "true";
    const lockTime = localStorage.getItem("lockTime");

    if (locked && lockTime) {
      const timePassed = Date.now() - parseInt(lockTime);

      if (timePassed < SECURITY_CONFIG.LOCKOUT_DURATION_MS) {
        const minutesRemaining = Math.ceil((SECURITY_CONFIG.LOCKOUT_DURATION_MS - timePassed) / 1000 / 60);
        toast({
          title: show(TEXT.AUTH.SECURITY.LOCKED_TITLE),
          description: show(TEXT.AUTH.SECURITY.LOCKED_MESSAGE, minutesRemaining),
          variant: "destructive",
        });
        return false;
      } else {
        // Timeout pasado, desbloquear
        localStorage.setItem("locked", "false");
        localStorage.setItem("attempts", "0");
        setIsLocked(false);
      }
    }

    // Validar contraseña (case insensitive)
    const isValid = VALID_PASSWORDS.some(
      validPass => validPass.toLowerCase() === password.trim().toLowerCase()
    );

    if (!isValid) {
      // Incrementar intentos fallidos
      const currentAttempts = parseInt(localStorage.getItem("attempts") || "0");
      const newAttempts = currentAttempts + 1;
      localStorage.setItem("attempts", newAttempts.toString());

      if (newAttempts >= SECURITY_CONFIG.MAX_ATTEMPTS) {
        // Bloquear
        localStorage.setItem("locked", "true");
        localStorage.setItem("lockTime", Date.now().toString());
        setIsLocked(true);
        toast({
          title: show(TEXT.AUTH.SECURITY.LOCKED_TITLE),
          description: show(TEXT.AUTH.SECURITY.LOCKED_MAX_ATTEMPTS_MESSAGE),
          variant: "destructive",
        });
      } else {
        toast({
          title: show(TEXT.AUTH.SECURITY.PASSWORD_INCORRECT_TITLE),
          description: show(TEXT.AUTH.SECURITY.PASSWORD_INCORRECT_MESSAGE, SECURITY_CONFIG.MAX_ATTEMPTS - newAttempts),
          variant: "destructive",
        });
      }
      return false;
    }

    // Contraseña correcta, resetear intentos
    localStorage.setItem("attempts", "0");
    return true;
  };

  const handleNewUser = async () => {
    if (!newUserName.trim()) {
      toast({
        title: show(TEXT.AUTH.TOAST.ERROR_TITLE),
        description: show(TEXT.AUTH.TOAST.ERROR_EMPTY_NAME),
        variant: "destructive",
      });
      return;
    }

    if (!newUserPassword.trim()) {
      toast({
        title: show(TEXT.AUTH.TOAST.ERROR_TITLE),
        description: show(TEXT.AUTH.SECURITY.PASSWORD_REQUIRED),
        variant: "destructive",
      });
      return;
    }

    // Validar contraseña
    if (!validatePassword(newUserPassword)) {
      return;
    }

    // Validar si el nombre ya existe usando normalización
    const userExists = EXISTING_USERS.some(existingUser =>
      areNamesEqual(existingUser, newUserName)
    );

    if (userExists) {
      toast({
        title: show(TEXT.AUTH.TOAST.USER_EXISTS_TITLE),
        description: show(TEXT.AUTH.TOAST.USER_EXISTS_MESSAGE),
        variant: "destructive",
      });
      return;
    }

    setIsLoading(true);

    // Simular llamada API POST
    await new Promise(resolve => setTimeout(resolve, 1000));

    toast({
      title: show(TEXT.AUTH.TOAST.WELCOME_NEW_TITLE),
      description: show(TEXT.AUTH.TOAST.WELCOME_NEW_MESSAGE, newUserName),
    });

    setIsLoading(false);
    navigate("/dashboard");
  };

  const handleExistingUser = async () => {
    if (!selectedUser) {
      toast({
        title: show(TEXT.AUTH.TOAST.ERROR_TITLE),
        description: show(TEXT.AUTH.TOAST.ERROR_SELECT_USER),
        variant: "destructive",
      });
      return;
    }

    if (!existingUserPassword.trim()) {
      toast({
        title: show(TEXT.AUTH.TOAST.ERROR_TITLE),
        description: show(TEXT.AUTH.SECURITY.PASSWORD_REQUIRED),
        variant: "destructive",
      });
      return;
    }

    // Validar contraseña
    if (!validatePassword(existingUserPassword)) {
      return;
    }

    setIsLoading(true);

    // Simular llamada API GET
    await new Promise(resolve => setTimeout(resolve, 1000));

    toast({
      title: show(TEXT.AUTH.TOAST.WELCOME_BACK_TITLE),
      description: show(TEXT.AUTH.TOAST.WELCOME_BACK_MESSAGE, selectedUser),
    });

    setIsLoading(false);
    navigate("/dashboard");
  };

  return (
    <div className="min-h-screen relative overflow-hidden flex items-center justify-center p-4">
      {/* Skip to main content link for accessibility */}
      <a
        href="#auth-form"
        className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-50 focus:bg-primary focus:text-primary-foreground focus:px-4 focus:py-2 focus:rounded-md"
      >
        {TEXT.APP.SKIP_TO_CONTENT}
      </a>

      {/* Background */}
      <div
        className="absolute inset-0 bg-cover bg-center"
        style={{
          backgroundImage: `url(${christmasHero})`,
          filter: "brightness(0.5)"
        }}
        role="img"
        aria-label={TEXT.LANDING.HERO_DESCRIPTION}
      />

      {/* Sparkle Effects - Magic Stars (decorative) */}
      <StarryBackground starCount={STAR_CONFIG.AUTH_STAR_COUNT} aria-hidden="true" />

      {/* Main Content */}
      <main
        id="auth-form"
        className="relative z-10 w-full max-w-md mx-auto animate-fade-in px-4 sm:px-0"
        role="main"
        aria-label={TEXT.ACCESSIBILITY.MAIN_CONTENT}
      >
        <Card className="shadow-christmas backdrop-blur-sm bg-card/95">
          <CardHeader className="text-center space-y-2 px-4 sm:px-6">
            <div className="flex justify-center mb-2" aria-hidden="true">
              <Gift className="w-10 h-10 sm:w-12 sm:h-12 text-primary" />
            </div>
            <CardTitle className="text-2xl sm:text-3xl font-bold text-gradient-christmas">
              {show(TEXT.AUTH.TITLE)}
            </CardTitle>
            <CardDescription className="text-sm sm:text-base">
              {show(TEXT.AUTH.SUBTITLE)}
            </CardDescription>
          </CardHeader>
          <CardContent className="px-4 sm:px-6">
            <Tabs defaultValue="new" className="w-full">
              <TabsList className="grid w-full grid-cols-2 text-xs sm:text-sm" aria-label="Tipo de usuario">
                <TabsTrigger value="new" className="gap-1 sm:gap-2" aria-label={TEXT.AUTH.NEW_USER.TAB_LABEL}>
                  <UserPlus className="w-3 h-3 sm:w-4 sm:h-4" aria-hidden="true" />
                  <span className="hidden sm:inline">{show(TEXT.AUTH.NEW_USER.TAB_LABEL)}</span>
                  <span className="sm:hidden">Nuevo</span>
                </TabsTrigger>
                <TabsTrigger value="existing" className="gap-1 sm:gap-2" aria-label={TEXT.AUTH.EXISTING_USER.TAB_LABEL}>
                  <LogIn className="w-3 h-3 sm:w-4 sm:h-4" aria-hidden="true" />
                  <span className="hidden sm:inline">{show(TEXT.AUTH.EXISTING_USER.TAB_LABEL)}</span>
                  <span className="sm:hidden">Existente</span>
                </TabsTrigger>
              </TabsList>

              {/* Usuario Nuevo */}
              <TabsContent value="new" className="space-y-4">
                {isLocked && (
                  <div
                    className="p-3 rounded-md bg-destructive/10 border border-destructive/20 flex items-center gap-2"
                    role="alert"
                    aria-live="polite"
                  >
                    <Lock className="w-4 h-4 text-destructive" aria-hidden="true" />
                    <p className="text-xs text-destructive">
                      {show(TEXT.AUTH.SECURITY.LOCKED_COUNTDOWN_LABEL, { minutes: Math.floor(remainingTime / 60), seconds: remainingTime % 60 })}
                    </p>
                  </div>
                )}
                <div className="space-y-2">
                  <Label htmlFor="fullname">
                    {show(TEXT.AUTH.NEW_USER.NAME_LABEL)}
                    <span className="sr-only">{TEXT.ACCESSIBILITY.REQUIRED_FIELD}</span>
                  </Label>
                  <Input
                    id="fullname"
                    placeholder={show(TEXT.AUTH.NEW_USER.NAME_PLACEHOLDER)}
                    value={newUserName}
                    onChange={(e) => setNewUserName(e.target.value)}
                    disabled={isLocked}
                    aria-required="true"
                    aria-describedby="fullname-help"
                    autoComplete="name"
                  />
                  <p id="fullname-help" className="text-xs text-muted-foreground">
                    {show(TEXT.AUTH.NEW_USER.NAME_HELP)}
                  </p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="new-password">
                    {show(TEXT.AUTH.NEW_USER.PASSWORD_LABEL)}
                    <span className="sr-only">{TEXT.ACCESSIBILITY.REQUIRED_FIELD}</span>
                  </Label>
                  <Input
                    id="new-password"
                    type="password"
                    placeholder={show(TEXT.AUTH.NEW_USER.PASSWORD_PLACEHOLDER)}
                    value={newUserPassword}
                    onChange={(e) => setNewUserPassword(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && handleNewUser()}
                    disabled={isLocked}
                    aria-required="true"
                    autoComplete="new-password"
                  />
                </div>
                <Button
                  variant="hero"
                  className="w-full"
                  onClick={handleNewUser}
                  disabled={isLoading || isLocked}
                  aria-busy={isLoading}
                >
                  {isLoading ? show(TEXT.AUTH.NEW_USER.BUTTON_LOADING) : show(TEXT.AUTH.NEW_USER.BUTTON)}
                  <UserPlus className="ml-2 w-4 h-4" aria-hidden="true" />
                </Button>
              </TabsContent>

              {/* Usuario Existente */}
              <TabsContent value="existing" className="space-y-4">
                {isLocked && (
                  <div
                    className="p-3 rounded-md bg-destructive/10 border border-destructive/20 flex items-center gap-2"
                    role="alert"
                    aria-live="polite"
                  >
                    <Lock className="w-4 h-4 text-destructive" aria-hidden="true" />
                    <p className="text-xs text-destructive">
                      {show(TEXT.AUTH.SECURITY.LOCKED_COUNTDOWN_LABEL, { minutes: Math.floor(remainingTime / 60), seconds: remainingTime % 60 })}
                    </p>
                  </div>
                )}
                <div className="space-y-2">
                  <Label htmlFor="user-select">
                    {show(TEXT.AUTH.EXISTING_USER.SELECT_LABEL)}
                    <span className="sr-only">{TEXT.ACCESSIBILITY.REQUIRED_FIELD}</span>
                  </Label>
                  <Select value={selectedUser} onValueChange={setSelectedUser} disabled={isLocked}>
                    <SelectTrigger id="user-select" aria-required="true" aria-describedby="user-select-help">
                      <SelectValue placeholder={show(TEXT.AUTH.EXISTING_USER.SELECT_PLACEHOLDER)} />
                    </SelectTrigger>
                    <SelectContent className="bg-popover">
                      {EXISTING_USERS.map((user) => (
                        <SelectItem key={user} value={user}>
                          {user}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p id="user-select-help" className="text-xs text-muted-foreground">
                    {show(TEXT.AUTH.EXISTING_USER.SELECT_HELP)}
                  </p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="existing-password">
                    {show(TEXT.AUTH.EXISTING_USER.PASSWORD_LABEL)}
                    <span className="sr-only">{TEXT.ACCESSIBILITY.REQUIRED_FIELD}</span>
                  </Label>
                  <Input
                    id="existing-password"
                    type="password"
                    placeholder={show(TEXT.AUTH.EXISTING_USER.PASSWORD_PLACEHOLDER)}
                    value={existingUserPassword}
                    onChange={(e) => setExistingUserPassword(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && handleExistingUser()}
                    disabled={isLocked}
                    aria-required="true"
                    autoComplete="current-password"
                  />
                </div>
                <Button
                  variant="festive"
                  className="w-full"
                  onClick={handleExistingUser}
                  disabled={isLoading || isLocked}
                  aria-busy={isLoading}
                >
                  {isLoading ? show(TEXT.AUTH.EXISTING_USER.BUTTON_LOADING) : show(TEXT.AUTH.EXISTING_USER.BUTTON)}
                  <LogIn className="ml-2 w-4 h-4" aria-hidden="true" />
                </Button>
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>

        {/* Back Button */}
        <nav className="mt-4 text-center" aria-label={TEXT.ACCESSIBILITY.MAIN_NAVIGATION}>
          <Button
            variant="ghost"
            onClick={() => navigate("/")}
            className="text-christmas-snow hover:text-christmas-snow/80"
            aria-label={TEXT.AUTH.BACK_BUTTON_ARIA}
          >
            {show(TEXT.AUTH.BACK_BUTTON)}
          </Button>
        </nav>
      </main>
    </div>
  );
};

export default Auth;
