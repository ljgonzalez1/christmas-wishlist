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

// Usuarios iniciales "seed" para poblar la API si está vacía
const EXISTING_USERS = [
  "María García",
  "Juan Pérez",
  "Ana Martínez",
  "Carlos López",
  "Sofia Rodríguez"
];

// Base URL de la API FastAPI
const API_BASE = "http://localhost:8000/api/v1";

// Tipo de usuario según la respuesta de la API
type ApiUser = {
  id: number;
  name: string;
};

// Clave para guardar el usuario actual en localStorage
const CURRENT_USER_KEY = "navidad.currentUser";

const Auth = () => {
  const navigate = useNavigate();
  const { toast } = useToast();

  // Estado de autenticación / formularios
  const [newUserName, setNewUserName] = useState("");
  const [newUserPassword, setNewUserPassword] = useState("");
  const [selectedUser, setSelectedUser] = useState(""); // aquí guardaremos el ID del usuario (en string)
  const [existingUserPassword, setExistingUserPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  // Estado de bloqueo por intentos (solo frontend)
  const [isLocked, setIsLocked] = useState(false);
  const [remainingTime, setRemainingTime] = useState(0);

  // Usuarios cargados desde la API
  const [users, setUsers] = useState<ApiUser[]>([]);
  const [isLoadingUsers, setIsLoadingUsers] = useState(false);

  // ---------------------------------------------------------------------------
  // Inicializar localStorage y verificar estado de bloqueo
  // ---------------------------------------------------------------------------
  useEffect(() => {
    if (localStorage.getItem("locked") === null) {
      localStorage.setItem("locked", "false");
    }
    if (localStorage.getItem("attempts") === null) {
      localStorage.setItem("attempts", "0");
    }

    const locked = localStorage.getItem("locked") === "true";
    const lockTime = localStorage.getItem("lockTime");

    if (locked && lockTime) {
      const timePassed = Date.now() - parseInt(lockTime);
      const timeRemaining = SECURITY_CONFIG.LOCKOUT_DURATION_MS - timePassed;

      if (timeRemaining > 0) {
        setIsLocked(true);
        setRemainingTime(Math.ceil(timeRemaining / 1000));
      } else {
        localStorage.setItem("locked", "false");
        localStorage.setItem("attempts", "0");
        setIsLocked(false);
      }
    }
  }, []);

  // ---------------------------------------------------------------------------
  // Timer para actualizar el tiempo restante de bloqueo
  // ---------------------------------------------------------------------------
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

  // ---------------------------------------------------------------------------
  // Cargar usuarios desde la API y, si está vacía, sembrar EXISTING_USERS
  // ---------------------------------------------------------------------------
  useEffect(() => {
    const loadUsers = async () => {
      setIsLoadingUsers(true);
      try {
        const res = await fetch(`${API_BASE}/users`);
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }

        const data = (await res.json()) as ApiUser[];

        if (data.length === 0) {
          // La "BD" en memoria está vacía -> crear los usuarios por defecto
          const createdUsers: ApiUser[] = [];

          for (const name of EXISTING_USERS) {
            try {
              const createRes = await fetch(`${API_BASE}/users/new`, {
                method: "POST",
                headers: {
                  "Content-Type": "application/json",
                },
                body: JSON.stringify({ name }),
              });

              if (!createRes.ok) {
                // Si hay conflicto (usuario ya existe) o error, lo ignoramos en este contexto
                continue;
              }

              const body = await createRes.json();
              if (body?.success && typeof body.id === "number") {
                createdUsers.push({
                  id: body.id,
                  name: body.name ?? name,
                });
              }
            } catch {
              // Ignoramos errores individuales de creación; no son críticos para esta pantalla
            }
          }

          setUsers(createdUsers);
        } else {
          setUsers(data);
        }
      } catch (error) {
        console.error(error);
        toast({
          title: show(TEXT.AUTH.TOAST.ERROR_TITLE),
          description: "No se pudieron cargar los usuarios. Revisa que la API esté disponible.",
          variant: "destructive",
        });
      } finally {
        setIsLoadingUsers(false);
      }
    };

    loadUsers();
  }, [toast]);

  // ---------------------------------------------------------------------------
  // Validación de contraseña (solo frontend, inseguro a propósito)
  // ---------------------------------------------------------------------------
  const validatePassword = (password: string): boolean => {
    const locked = localStorage.getItem("locked") === "true";
    const lockTime = localStorage.getItem("lockTime");

    if (locked && lockTime) {
      const timePassed = Date.now() - parseInt(lockTime);

      if (timePassed < SECURITY_CONFIG.LOCKOUT_DURATION_MS) {
        const minutesRemaining = Math.ceil(
          (SECURITY_CONFIG.LOCKOUT_DURATION_MS - timePassed) / 1000 / 60
        );
        toast({
          title: show(TEXT.AUTH.SECURITY.LOCKED_TITLE),
          description: show(TEXT.AUTH.SECURITY.LOCKED_MESSAGE, minutesRemaining),
          variant: "destructive",
        });
        return false;
      } else {
        localStorage.setItem("locked", "false");
        localStorage.setItem("attempts", "0");
        setIsLocked(false);
      }
    }

    const isValid = VALID_PASSWORDS.some(
      validPass => validPass.toLowerCase() === password.trim().toLowerCase()
    );

    if (!isValid) {
      const currentAttempts = parseInt(localStorage.getItem("attempts") || "0");
      const newAttempts = currentAttempts + 1;
      localStorage.setItem("attempts", newAttempts.toString());

      if (newAttempts >= SECURITY_CONFIG.MAX_ATTEMPTS) {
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
          description: show(
            TEXT.AUTH.SECURITY.PASSWORD_INCORRECT_MESSAGE,
            SECURITY_CONFIG.MAX_ATTEMPTS - newAttempts
          ),
          variant: "destructive",
        });
      }
      return false;
    }

    localStorage.setItem("attempts", "0");
    return true;
  };

  // ---------------------------------------------------------------------------
  // Crear usuario nuevo -> POST /users/new
  // ---------------------------------------------------------------------------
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

    if (!validatePassword(newUserPassword)) {
      return;
    }

    // Verificar si ya existe un usuario con ese nombre, usando la lista de la API
    const userExists = users.some(user =>
      areNamesEqual(user.name, newUserName)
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

    try {
      const res = await fetch(`${API_BASE}/users/new`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ name: newUserName.trim() }),
      });

      const body = await res.json().catch(() => null as any);

      if (!res.ok || !body?.success || typeof body.id !== "number") {
        const message =
          body?.details ||
          body?.error ||
          body?.detail ||
          "No se pudo crear el usuario. Intenta nuevamente.";
        throw new Error(message);
      }

      const createdUser: ApiUser = {
        id: body.id,
        name: body.name ?? newUserName.trim(),
      };

      // Actualizar lista en memoria
      setUsers(prev => [...prev, createdUser]);

      // Guardar usuario "logueado" en localStorage (frontend-only)
      localStorage.setItem(CURRENT_USER_KEY, JSON.stringify(createdUser));

      toast({
        title: show(TEXT.AUTH.TOAST.WELCOME_NEW_TITLE),
        description: show(TEXT.AUTH.TOAST.WELCOME_NEW_MESSAGE, createdUser.name),
      });

      navigate("/dashboard");
    } catch (error) {
      console.error(error);
      toast({
        title: show(TEXT.AUTH.TOAST.ERROR_TITLE),
        description:
          error instanceof Error
            ? error.message
            : "No se pudo crear el usuario. Intenta nuevamente.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  // ---------------------------------------------------------------------------
  // Usuario existente -> selecciona desde los usuarios de la API
  // ---------------------------------------------------------------------------
  const handleExistingUser = async () => {
    if (users.length === 0) {
      toast({
        title: show(TEXT.AUTH.TOAST.ERROR_TITLE),
        description: "No hay usuarios registrados todavía. Crea uno nuevo primero.",
        variant: "destructive",
      });
      return;
    }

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

    if (!validatePassword(existingUserPassword)) {
      return;
    }

    const user = users.find(u => String(u.id) === selectedUser);

    if (!user) {
      toast({
        title: show(TEXT.AUTH.TOAST.ERROR_TITLE),
        description: "El usuario seleccionado no existe en la API.",
        variant: "destructive",
      });
      return;
    }

    setIsLoading(true);

    try {
      // Guardamos el usuario actual en localStorage, sin token ni nada (inseguro a propósito)
      localStorage.setItem(CURRENT_USER_KEY, JSON.stringify(user));

      toast({
        title: show(TEXT.AUTH.TOAST.WELCOME_BACK_TITLE),
        description: show(TEXT.AUTH.TOAST.WELCOME_BACK_MESSAGE, user.name),
      });

      navigate("/dashboard");
    } finally {
      setIsLoading(false);
    }
  };

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------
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
                      {show(
                        TEXT.AUTH.SECURITY.LOCKED_COUNTDOWN_LABEL,
                        { minutes: Math.floor(remainingTime / 60), seconds: remainingTime % 60 }
                      )}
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
                      {show(
                        TEXT.AUTH.SECURITY.LOCKED_COUNTDOWN_LABEL,
                        { minutes: Math.floor(remainingTime / 60), seconds: remainingTime % 60 }
                      )}
                    </p>
                  </div>
                )}
                <div className="space-y-2">
                  <Label htmlFor="user-select">
                    {show(TEXT.AUTH.EXISTING_USER.SELECT_LABEL)}
                    <span className="sr-only">{TEXT.ACCESSIBILITY.REQUIRED_FIELD}</span>
                  </Label>
                  <Select
                    value={selectedUser}
                    onValueChange={setSelectedUser}
                    disabled={isLocked || isLoadingUsers || users.length === 0}
                  >
                    <SelectTrigger
                      id="user-select"
                      aria-required="true"
                      aria-describedby="user-select-help"
                    >
                      <SelectValue
                        placeholder={
                          isLoadingUsers
                            ? "Cargando usuarios..."
                            : show(TEXT.AUTH.EXISTING_USER.SELECT_PLACEHOLDER)
                        }
                      />
                    </SelectTrigger>
                    <SelectContent className="bg-popover">
                      {users.map((user) => (
                        <SelectItem key={user.id} value={String(user.id)}>
                          {user.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p id="user-select-help" className="text-xs text-muted-foreground">
                    {isLoadingUsers
                      ? "Cargando usuarios desde la API…"
                      : users.length === 0
                        ? "No hay usuarios registrados todavía. Crea uno nuevo primero."
                        : show(TEXT.AUTH.EXISTING_USER.SELECT_HELP)}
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
