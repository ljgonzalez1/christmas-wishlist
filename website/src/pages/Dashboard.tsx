import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Pencil, Plus, Trash2, X, Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { convertImageToWebP } from "@/lib/imageUtils";
import { Gift, RequestedGift, AdditionalGift } from "@/types/gift";
import { useIsMobile } from "@/hooks/use-mobile";
import { TEXT, show } from "@/lib/text";
import { IMAGE_CONFIG, STAR_CONFIG } from "@/lib/config";
import ReactMarkdown from "react-markdown";
import christmasHero from "@/assets/christmas-hero.jpg";
import { StarryBackground } from "@/components/StarryBackground";
import * as api from "@/lib/api";

const Dashboard = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const isMobile = useIsMobile();

  // User state from localStorage (set during auth)
  const [currentUserId, setCurrentUserId] = useState<number | null>(null);
  const [currentUserName, setCurrentUserName] = useState("");
  const [budget, setBudget] = useState(0);
  const [isBudgetDialogOpen, setIsBudgetDialogOpen] = useState(false);
  const [tempBudget, setTempBudget] = useState(budget);
  const [isLoading, setIsLoading] = useState(true);

  // Users map for resolving names
  const [usersMap, setUsersMap] = useState<Map<number, string>>(new Map());

  // My Wishes (gifts where uid = currentUserId)
  const [myWishes, setMyWishes] = useState<Gift[]>([]);
  const [isMyWishDialogOpen, setIsMyWishDialogOpen] = useState(false);
  const [isMyWishDetailOpen, setIsMyWishDetailOpen] = useState(false);
  const [editingMyWish, setEditingMyWish] = useState<Gift | null>(null);
  const [selectedMyWishDetail, setSelectedMyWishDetail] = useState<Gift | null>(null);
  const [myWishForm, setMyWishForm] = useState({
    name: "",
    description: "",
    link: "",
    price: "",
    place: "",
    imageBase64: "",
  });

  // Requested Gifts (Pool - gifts from other users)
  const [allGifts, setAllGifts] = useState<api.ApiGift[]>([]);
  const [myClaimedGifts, setMyClaimedGifts] = useState<RequestedGift[]>([]);
  const [isRequestedSelectOpen, setIsRequestedSelectOpen] = useState(false);
  const [isRequestedDetailOpen, setIsRequestedDetailOpen] = useState(false);
  const [selectedRequestedDetail, setSelectedRequestedDetail] = useState<RequestedGift | null>(null);

  // Additional Gifts (External gifts)
  const [additionalGifts, setAdditionalGifts] = useState<AdditionalGift[]>([]);
  const [isAdditionalDialogOpen, setIsAdditionalDialogOpen] = useState(false);
  const [isAdditionalDetailOpen, setIsAdditionalDetailOpen] = useState(false);
  const [editingAdditional, setEditingAdditional] = useState<AdditionalGift | null>(null);
  const [selectedAdditionalDetail, setSelectedAdditionalDetail] = useState<AdditionalGift | null>(null);
  const [additionalForm, setAdditionalForm] = useState({
    recipient: "",
    name: "",
    description: "",
    link: "",
    price: "",
    place: "",
    imageBase64: "",
  });

  // Image viewer modal
  const [imageViewerOpen, setImageViewerOpen] = useState(false);
  const [viewingImage, setViewingImage] = useState("");

  // Delete confirmation modal
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<{
    type: "myWish" | "claimed" | "additional";
    id: string;
    name: string;
  } | null>(null);

  // Load user and fetch all data
  const loadData = useCallback(async () => {
    try {
      setIsLoading(true);

      // Get current user from localStorage
      const storedUser = localStorage.getItem("currentUser");
      const storedUserId = localStorage.getItem("currentUserId");

      if (!storedUser || !storedUserId) {
        navigate("/auth");
        return;
      }

      const userId = parseInt(storedUserId);
      setCurrentUserId(userId);
      setCurrentUserName(storedUser);

      // Fetch all data in parallel
      const [usersData, giftsData, externalData] = await Promise.all([
        api.getUsers(),
        api.getGifts(),
        api.getExternalGifts(),
      ]);

      // Build users map
      const uMap = new Map<number, string>();
      usersData.forEach(u => uMap.set(u.id, u.name));
      setUsersMap(uMap);

      // Get current user's budget
      const currentUserData = usersData.find(u => u.id === userId);
      if (currentUserData) {
        setBudget(currentUserData.budget);
        setTempBudget(currentUserData.budget);
      }

      // Store all gifts for reference
      setAllGifts(giftsData);

      // Separate my wishes from pool
      const myGifts = giftsData.filter(g => g.uid === userId);

      // Fetch images for my gifts
      const myWishesWithImages: Gift[] = await Promise.all(
        myGifts.map(async (g) => {
          let imageBase64 = "";
          try {
            const imgData = await api.getGiftImage(g.id);
            imageBase64 = imgData.image_webp_base64 || "";
          } catch {
            // No image
          }
          return {
            id: g.id.toString(),
            name: g.name,
            description: g.description || undefined,
            link: g.link || undefined,
            imageBase64,
            price: g.price || 0,
            place: g.location || undefined,
            createdAt: new Date().toISOString(),
          };
        })
      );
      setMyWishes(myWishesWithImages);

      // Get claimed gifts (gifts taken by current user)
      const claimedGifts = giftsData.filter(g => g.taken_by_uid === userId && g.uid !== userId);
      const claimedWithImages: RequestedGift[] = await Promise.all(
        claimedGifts.map(async (g) => {
          let imageBase64 = "";
          try {
            const imgData = await api.getGiftImage(g.id);
            imageBase64 = imgData.image_webp_base64 || "";
          } catch {
            // No image
          }
          return {
            id: g.id.toString(),
            whoWants: uMap.get(g.uid) || "Desconocido",
            name: g.name,
            description: g.description || undefined,
            link: g.link || undefined,
            imageBase64,
            price: g.price || 0,
            place: g.location || undefined,
            claimedBy: currentUserData?.name,
            createdAt: new Date().toISOString(),
          };
        })
      );
      setMyClaimedGifts(claimedWithImages);

      // External gifts (additional gifts for this user)
      const myExternal = externalData.filter(g => g.uid === userId);
      const additionalMapped: AdditionalGift[] = myExternal.map(g => ({
        id: g.id.toString(),
        recipient: g.recipient,
        name: g.name,
        description: g.description || undefined,
        link: g.link || undefined,
        imageBase64: g.image_webp_base64 || undefined,
        price: g.price || 0,
        place: g.location || undefined,
        createdAt: new Date().toISOString(),
      }));
      setAdditionalGifts(additionalMapped);

    } catch (error) {
      console.error("Error loading data:", error);
      toast({
        variant: "destructive",
        title: "Error al cargar datos",
        description: "No se pudo conectar con el servidor",
      });
    } finally {
      setIsLoading(false);
    }
  }, [navigate, toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const totalExpenses = [...myClaimedGifts, ...additionalGifts].reduce(
    (sum, gift) => sum + gift.price,
    0
  );
  const remaining = budget - totalExpenses;

  const handleLogout = () => {
    localStorage.removeItem("currentUser");
    localStorage.removeItem("currentUserId");
    navigate("/auth");
  };

  const handleSaveBudget = async () => {
    if (!currentUserId) return;
    try {
      await api.updateUserBudget(currentUserId, tempBudget);
      setBudget(tempBudget);
      setIsBudgetDialogOpen(false);
      toast({
        title: "Presupuesto actualizado",
        description: `Nuevo presupuesto: $${tempBudget.toLocaleString()}`,
      });
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Error al actualizar presupuesto",
      });
    }
  };

  // My Wishes functions
  const handleMyWishImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!IMAGE_CONFIG.ALLOWED_FORMATS.includes(file.type)) {
      toast({
        variant: "destructive",
        title: TEXT.DASHBOARD.MY_WISHES.ERROR_INVALID_IMAGE,
      });
      return;
    }

    try {
      const webpBlob = await convertImageToWebP(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setMyWishForm({ ...myWishForm, imageBase64: reader.result as string });
      };
      reader.readAsDataURL(webpBlob);
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Error al procesar imagen",
      });
    }
  };

  const handleSaveMyWish = async () => {
    if (!currentUserId) return;

    if (!myWishForm.name) {
      toast({
        variant: "destructive",
        title: TEXT.DASHBOARD.MY_WISHES.ERROR_NAME_REQUIRED,
      });
      return;
    }
    if (!myWishForm.price) {
      toast({
        variant: "destructive",
        title: TEXT.DASHBOARD.MY_WISHES.ERROR_PRICE_REQUIRED,
      });
      return;
    }
    if (isNaN(Number(myWishForm.price))) {
      toast({
        variant: "destructive",
        title: TEXT.DASHBOARD.MY_WISHES.ERROR_PRICE_NUMBER,
      });
      return;
    }

    try {
      if (editingMyWish) {
        // Update existing gift
        await api.updateGift(parseInt(editingMyWish.id), {
          description: myWishForm.description || undefined,
          link: myWishForm.link || undefined,
          location: myWishForm.place || undefined,
          image_webp_base64: myWishForm.imageBase64 || undefined,
        });
      } else {
        // Create new gift
        await api.createGift({
          uid: currentUserId,
          name: myWishForm.name,
          description: myWishForm.description || undefined,
          link: myWishForm.link || undefined,
          location: myWishForm.place || undefined,
          image_webp_base64: myWishForm.imageBase64 || undefined,
          price: Number(myWishForm.price),
        });
      }

      // Reload data
      await loadData();

      setIsMyWishDialogOpen(false);
      setEditingMyWish(null);
      setMyWishForm({
        name: "",
        description: "",
        link: "",
        price: "",
        place: "",
        imageBase64: "",
      });

      toast({
        title: editingMyWish ? "Regalo actualizado" : "Regalo agregado",
      });
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Error al guardar regalo",
      });
    }
  };

  const handleDeleteMyWish = async (id: string) => {
    try {
      await api.deleteGift(parseInt(id));
      await loadData();
      toast({ title: "Regalo eliminado" });
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "Error al eliminar",
        description: error.message,
      });
    }
  };

  const openEditMyWish = (wish: Gift) => {
    setEditingMyWish(wish);
    setMyWishForm({
      name: wish.name,
      description: wish.description || "",
      link: wish.link || "",
      price: wish.price.toString(),
      place: wish.place || "",
      imageBase64: wish.imageBase64 || "",
    });
    setIsMyWishDialogOpen(true);
  };

  const openMyWishDetail = (wish: Gift) => {
    setSelectedMyWishDetail(wish);
    setIsMyWishDetailOpen(true);
  };

  // Requested Gifts functions
  const handleClaimGift = async (gift: RequestedGift) => {
    if (!currentUserId) return;
    try {
      await api.claimGift(parseInt(gift.id), currentUserId);
      await loadData();
      setIsRequestedSelectOpen(false);
      toast({
        title: "Regalo comprometido",
        description: `Has comprometido regalar "${gift.name}" a ${gift.whoWants}`,
      });
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "Error al reclamar regalo",
        description: error.message,
      });
    }
  };

  const handleUnclaimGift = async (id: string) => {
    try {
      await api.unclaimGift(parseInt(id));
      await loadData();
      toast({
        title: "Regalo liberado",
        description: "El regalo ha sido liberado de vuelta al pool",
      });
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "Error al liberar regalo",
        description: error.message,
      });
    }
  };

  const openRequestedDetail = (gift: RequestedGift) => {
    setSelectedRequestedDetail(gift);
    setIsRequestedDetailOpen(true);
  };

  // Available gifts from pool (not mine, not taken)
  const availableRequestedGifts: RequestedGift[] = allGifts
    .filter((g) => g.uid !== currentUserId && !g.taken_by_uid)
    .map((g) => ({
      id: g.id.toString(),
      whoWants: usersMap.get(g.uid) || "Desconocido",
      name: g.name,
      description: g.description || undefined,
      link: g.link || undefined,
      price: g.price || 0,
      place: g.location || undefined,
      createdAt: new Date().toISOString(),
    }))
    .sort((a, b) => {
      const nameCompare = a.whoWants.localeCompare(b.whoWants);
      if (nameCompare !== 0) return nameCompare;
      return a.price - b.price;
    });

  // Additional Gifts functions
  const handleAdditionalImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!IMAGE_CONFIG.ALLOWED_FORMATS.includes(file.type)) {
      toast({
        variant: "destructive",
        title: TEXT.DASHBOARD.ADDITIONAL_GIFTS.ERROR_INVALID_IMAGE,
      });
      return;
    }

    try {
      const webpBlob = await convertImageToWebP(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setAdditionalForm({ ...additionalForm, imageBase64: reader.result as string });
      };
      reader.readAsDataURL(webpBlob);
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Error al procesar imagen",
      });
    }
  };

  const handleSaveAdditional = async () => {
    if (!currentUserId) return;

    if (!additionalForm.recipient) {
      toast({
        variant: "destructive",
        title: TEXT.DASHBOARD.ADDITIONAL_GIFTS.ERROR_RECIPIENT_REQUIRED,
      });
      return;
    }
    if (!additionalForm.name) {
      toast({
        variant: "destructive",
        title: TEXT.DASHBOARD.ADDITIONAL_GIFTS.ERROR_NAME_REQUIRED,
      });
      return;
    }
    if (!additionalForm.price) {
      toast({
        variant: "destructive",
        title: TEXT.DASHBOARD.ADDITIONAL_GIFTS.ERROR_PRICE_REQUIRED,
      });
      return;
    }
    if (isNaN(Number(additionalForm.price))) {
      toast({
        variant: "destructive",
        title: TEXT.DASHBOARD.ADDITIONAL_GIFTS.ERROR_PRICE_NUMBER,
      });
      return;
    }

    try {
      if (editingAdditional) {
        await api.updateExternalGift(parseInt(editingAdditional.id), {
          recipient: additionalForm.recipient,
          name: additionalForm.name,
          description: additionalForm.description || undefined,
          link: additionalForm.link || undefined,
          location: additionalForm.place || undefined,
          image_webp_base64: additionalForm.imageBase64 || undefined,
          price: Number(additionalForm.price),
        });
      } else {
        await api.createExternalGift({
          uid: currentUserId,
          recipient: additionalForm.recipient,
          name: additionalForm.name,
          description: additionalForm.description || undefined,
          link: additionalForm.link || undefined,
          location: additionalForm.place || undefined,
          image_webp_base64: additionalForm.imageBase64 || undefined,
          price: Number(additionalForm.price),
        });
      }

      await loadData();

      setIsAdditionalDialogOpen(false);
      setEditingAdditional(null);
      setAdditionalForm({
        recipient: "",
        name: "",
        description: "",
        link: "",
        price: "",
        place: "",
        imageBase64: "",
      });

      toast({
        title: editingAdditional ? "Regalo actualizado" : "Regalo agregado",
      });
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Error al guardar regalo",
      });
    }
  };

  const handleDeleteAdditional = async (id: string) => {
    try {
      await api.deleteExternalGift(parseInt(id));
      await loadData();
      toast({ title: "Regalo eliminado" });
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "Error al eliminar",
        description: error.message,
      });
    }
  };

  // Delete confirmation handlers
  const requestDelete = (type: "myWish" | "claimed" | "additional", id: string, name: string) => {
    setPendingDelete({ type, id, name });
    setDeleteConfirmOpen(true);
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;

    const { type, id } = pendingDelete;
    setDeleteConfirmOpen(false);

    if (type === "myWish") {
      await handleDeleteMyWish(id);
    } else if (type === "claimed") {
      await handleUnclaimGift(id);
    } else if (type === "additional") {
      await handleDeleteAdditional(id);
    }

    setPendingDelete(null);
    // Close detail modals if open
    setIsMyWishDetailOpen(false);
    setIsRequestedDetailOpen(false);
    setIsAdditionalDetailOpen(false);
  };

  const openEditAdditional = (gift: AdditionalGift) => {
    setEditingAdditional(gift);
    setAdditionalForm({
      recipient: gift.recipient,
      name: gift.name,
      description: gift.description || "",
      link: gift.link || "",
      price: gift.price.toString(),
      place: gift.place || "",
      imageBase64: gift.imageBase64 || "",
    });
    setIsAdditionalDialogOpen(true);
  };

  const openAdditionalDetail = (gift: AdditionalGift) => {
    setSelectedAdditionalDetail(gift);
    setIsAdditionalDetailOpen(true);
  };

  const openImageViewer = (imageBase64: string) => {
    setViewingImage(imageBase64);
    setImageViewerOpen(true);
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center relative overflow-hidden">
        <div
          className="absolute inset-0 bg-cover bg-center"
          style={{
            backgroundImage: `url(${christmasHero})`,
            filter: "brightness(0.6)"
          }}
        />
        <StarryBackground starCount={STAR_CONFIG.LANDING_STAR_COUNT} aria-hidden="true" />
        <div className="relative z-10 flex flex-col items-center gap-4">
          <Loader2 className="h-12 w-12 animate-spin text-christmas-snow" />
          <p className="text-christmas-snow text-lg">Cargando...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen relative overflow-hidden">
      {/* Skip to main content link for accessibility */}
      <a
        href="#main-dashboard"
        className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-50 focus:bg-primary focus:text-primary-foreground focus:px-4 focus:py-2 focus:rounded-md"
      >
        {TEXT.APP.SKIP_TO_CONTENT}
      </a>

      {/* Background Image with Overlay */}
      <div
        className="absolute inset-0 bg-cover bg-center"
        style={{
          backgroundImage: `url(${christmasHero})`,
          filter: "brightness(0.6)"
        }}
        role="img"
        aria-label={TEXT.LANDING.HERO_DESCRIPTION}
      />

      {/* Sparkle Effects - Magic Stars (decorative) */}
      <StarryBackground starCount={STAR_CONFIG.LANDING_STAR_COUNT} aria-hidden="true" />

      {/* Main Content */}
      <main
        id="main-dashboard"
        className="relative z-10 p-4 md:p-8"
        role="main"
        aria-label={TEXT.ACCESSIBILITY.MAIN_CONTENT}
      >
        <div className="max-w-6xl mx-auto space-y-8">
          {/* Header */}
          <header className="flex justify-between items-center">
            <div>
              <h1 className="text-3xl font-bold text-christmas-snow drop-shadow-lg">{TEXT.DASHBOARD.TITLE}</h1>
              <p className="text-christmas-snow/80 mt-1 drop-shadow" aria-live="polite">
                {TEXT.DASHBOARD.GREETING ? TEXT.DASHBOARD.GREETING(currentUserName) : `Hola, ${currentUserName}`}
              </p>
            </div>
            <nav aria-label={TEXT.ACCESSIBILITY.MAIN_NAVIGATION}>
              <Button
                variant="outline"
                onClick={handleLogout}
                className="bg-card/90 backdrop-blur-sm"
                aria-label={TEXT.DASHBOARD.LOGOUT_BUTTON_ARIA}
              >
                {TEXT.DASHBOARD.LOGOUT_BUTTON}
              </Button>
            </nav>
          </header>

          {/* Budget Card */}
          <Card className="p-6 shadow-christmas backdrop-blur-sm bg-card/95">
            <div className="space-y-4">
              <div className="flex justify-between items-start">
                <div>
                  <h2 className="text-xl font-semibold">{TEXT.DASHBOARD.BUDGET.TITLE}</h2>
                  <p className="text-3xl font-bold text-primary mt-2">
                    ${budget.toLocaleString()}
                  </p>
                </div>
                <Dialog open={isBudgetDialogOpen} onOpenChange={(open) => {
                  if (open) setTempBudget(budget);
                  setIsBudgetDialogOpen(open);
                }}>
                  <DialogTrigger asChild>
                    <Button variant="outline" size="sm">
                      <Pencil className="h-4 w-4 mr-2" />
                      {TEXT.DASHBOARD.BUDGET.EDIT_BUTTON}
                    </Button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>{TEXT.DASHBOARD.BUDGET.DIALOG_TITLE}</DialogTitle>
                      <DialogDescription>
                        {TEXT.DASHBOARD.BUDGET.DIALOG_DESCRIPTION}
                      </DialogDescription>
                    </DialogHeader>
                    <div className="space-y-4">
                      <div>
                        <Label>{TEXT.DASHBOARD.BUDGET.BUDGET_LABEL}</Label>
                        <Input
                          type="number"
                          value={tempBudget}
                          onChange={(e) => setTempBudget(Number(e.target.value))}
                        />
                      </div>
                      <div className="flex gap-2 justify-end">
                        <Button variant="outline" onClick={() => setIsBudgetDialogOpen(false)}>
                          {TEXT.DASHBOARD.BUDGET.CANCEL_BUTTON}
                        </Button>
                        <Button onClick={handleSaveBudget}>
                          {TEXT.DASHBOARD.BUDGET.SAVE_BUTTON}
                        </Button>
                      </div>
                    </div>
                  </DialogContent>
                </Dialog>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-muted-foreground">
                    {TEXT.DASHBOARD.BUDGET.TOTAL_EXPENSES}
                  </p>
                  <p className="text-2xl font-semibold">${totalExpenses.toLocaleString()}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">
                    {TEXT.DASHBOARD.BUDGET.REMAINING}
                  </p>
                  <p className="text-2xl font-semibold">${remaining.toLocaleString()}</p>
                </div>
              </div>
            </div>
          </Card>

          {/* My Wishes Section */}
          <Card className="p-6 shadow-christmas backdrop-blur-sm bg-card/95">
            <div className="flex justify-between items-center mb-4">
              <div>
                <h2 className="text-xl font-semibold">{TEXT.DASHBOARD.MY_WISHES.TITLE}</h2>
                <p className="text-sm text-muted-foreground">
                  {TEXT.DASHBOARD.MY_WISHES.SUBTITLE}
                </p>
              </div>
              <Dialog
                open={isMyWishDialogOpen}
                onOpenChange={(open) => {
                  setIsMyWishDialogOpen(open);
                  if (!open) {
                    setEditingMyWish(null);
                    setMyWishForm({
                      name: "",
                      description: "",
                      link: "",
                      price: "",
                      place: "",
                      imageBase64: "",
                    });
                  }
                }}
              >
                <DialogTrigger asChild>
                  <Button>
                    <Plus className="h-4 w-4 mr-2" />
                    {TEXT.DASHBOARD.MY_WISHES.ADD_BUTTON}
                  </Button>
                </DialogTrigger>
                <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
                  <DialogHeader>
                    <DialogTitle>
                      {editingMyWish
                        ? TEXT.DASHBOARD.MY_WISHES.EDIT_DIALOG_TITLE
                        : TEXT.DASHBOARD.MY_WISHES.ADD_DIALOG_TITLE}
                    </DialogTitle>
                  </DialogHeader>
                  <div className="space-y-4">
                    <div>
                      <Label>{TEXT.DASHBOARD.MY_WISHES.NAME_LABEL}</Label>
                      <Input
                        value={myWishForm.name}
                        onChange={(e) => setMyWishForm({ ...myWishForm, name: e.target.value })}
                        placeholder={TEXT.DASHBOARD.MY_WISHES.NAME_PLACEHOLDER}
                        disabled={!!editingMyWish}
                      />
                    </div>
                    <div>
                      <Label>{TEXT.DASHBOARD.MY_WISHES.DESCRIPTION_LABEL}</Label>
                      <Textarea
                        value={myWishForm.description}
                        onChange={(e) =>
                          setMyWishForm({ ...myWishForm, description: e.target.value })
                        }
                        placeholder={TEXT.DASHBOARD.MY_WISHES.DESCRIPTION_PLACEHOLDER}
                        rows={3}
                      />
                    </div>
                    <div>
                      <Label>{TEXT.DASHBOARD.MY_WISHES.LINK_LABEL}</Label>
                      <Input
                        value={myWishForm.link}
                        onChange={(e) => setMyWishForm({ ...myWishForm, link: e.target.value })}
                        placeholder={TEXT.DASHBOARD.MY_WISHES.LINK_PLACEHOLDER}
                      />
                    </div>
                    <div>
                      <Label>{TEXT.DASHBOARD.MY_WISHES.PRICE_LABEL}</Label>
                      <Input
                        type="number"
                        value={myWishForm.price}
                        onChange={(e) => setMyWishForm({ ...myWishForm, price: e.target.value })}
                        placeholder={TEXT.DASHBOARD.MY_WISHES.PRICE_PLACEHOLDER}
                        disabled={!!editingMyWish}
                      />
                    </div>
                    <div>
                      <Label>{TEXT.DASHBOARD.MY_WISHES.PLACE_LABEL}</Label>
                      <Input
                        value={myWishForm.place}
                        onChange={(e) => setMyWishForm({ ...myWishForm, place: e.target.value })}
                        placeholder={TEXT.DASHBOARD.MY_WISHES.PLACE_PLACEHOLDER}
                      />
                    </div>
                    <div>
                      <Label>{TEXT.DASHBOARD.MY_WISHES.PHOTO_LABEL}</Label>
                      <div className="space-y-2">
                        <Input
                          type="file"
                          accept="image/jpeg,image/jpg,image/png,image/webp"
                          onChange={handleMyWishImageUpload}
                          className="cursor-pointer"
                        />
                        <p className="text-sm text-muted-foreground">
                          {TEXT.DASHBOARD.MY_WISHES.PHOTO_DRAG}
                        </p>
                        {myWishForm.imageBase64 && (
                          <img
                            src={myWishForm.imageBase64}
                            alt="Preview"
                            className="max-w-xs rounded border cursor-pointer"
                            onClick={() => openImageViewer(myWishForm.imageBase64)}
                          />
                        )}
                      </div>
                    </div>
                    <div className="flex gap-2 justify-end">
                      <Button
                        variant="outline"
                        onClick={() => {
                          setIsMyWishDialogOpen(false);
                          setEditingMyWish(null);
                          setMyWishForm({
                            name: "",
                            description: "",
                            link: "",
                            price: "",
                            place: "",
                            imageBase64: "",
                          });
                        }}
                      >
                        {TEXT.DASHBOARD.MY_WISHES.CANCEL_BUTTON}
                      </Button>
                      <Button onClick={handleSaveMyWish}>
                        {TEXT.DASHBOARD.MY_WISHES.SAVE_BUTTON}
                      </Button>
                    </div>
                  </div>
                </DialogContent>
              </Dialog>
            </div>

            {isMobile ? (
              <div className="space-y-2">
                {myWishes.map((wish) => (
                  <div
                    key={wish.id}
                    className="p-3 border rounded cursor-pointer hover:bg-accent"
                    onClick={() => openMyWishDetail(wish)}
                  >
                    <p className="font-medium">{wish.name}</p>
                    <p className="text-sm text-muted-foreground">${wish.price.toLocaleString()}</p>
                  </div>
                ))}
                {myWishes.length === 0 && (
                  <p className="text-center text-muted-foreground py-4">No tienes deseos agregados</p>
                )}
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{TEXT.DASHBOARD.MY_WISHES.TABLE_PHOTO}</TableHead>
                    <TableHead>{TEXT.DASHBOARD.MY_WISHES.TABLE_NAME}</TableHead>
                    <TableHead>{TEXT.DASHBOARD.MY_WISHES.TABLE_DESCRIPTION}</TableHead>
                    <TableHead>{TEXT.DASHBOARD.MY_WISHES.TABLE_PLACE}</TableHead>
                    <TableHead>{TEXT.DASHBOARD.MY_WISHES.TABLE_LINK}</TableHead>
                    <TableHead>{TEXT.DASHBOARD.MY_WISHES.TABLE_PRICE}</TableHead>
                    <TableHead>{TEXT.DASHBOARD.MY_WISHES.TABLE_ACTIONS}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {myWishes.map((wish) => (
                    <TableRow key={wish.id}>
                      <TableCell>
                        {wish.imageBase64 ? (
                          <img
                            src={wish.imageBase64}
                            alt={wish.name}
                            className="w-12 h-12 object-cover rounded cursor-pointer"
                            onClick={() => openImageViewer(wish.imageBase64!)}
                          />
                        ) : (
                          <div className="w-12 h-12 bg-muted rounded" />
                        )}
                      </TableCell>
                      <TableCell className="font-medium">{wish.name}</TableCell>
                      <TableCell className="max-w-xs">
                        <div className="prose prose-sm max-w-none break-words">
                          <ReactMarkdown>{wish.description || ""}</ReactMarkdown>
                        </div>
                      </TableCell>
                      <TableCell>{wish.place || "-"}</TableCell>
                      <TableCell>
                        {wish.link ? (
                          <a
                            href={wish.link}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-primary hover:underline"
                          >
                            Ver
                          </a>
                        ) : (
                          "-"
                        )}
                      </TableCell>
                      <TableCell>${wish.price.toLocaleString()}</TableCell>
                      <TableCell>
                        <div className="flex gap-2">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => openEditMyWish(wish)}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => requestDelete("myWish", wish.id, wish.name)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                  {myWishes.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={7} className="text-center text-muted-foreground py-4">
                        No tienes deseos agregados
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            )}
          </Card>

          {/* Requested Gifts Section */}
          <Card className="p-6 shadow-christmas backdrop-blur-sm bg-card/95">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-semibold">
                {TEXT.DASHBOARD.REQUESTED_GIFTS.TITLE}
              </h2>
              <Dialog open={isRequestedSelectOpen} onOpenChange={setIsRequestedSelectOpen}>
                <DialogTrigger asChild>
                  <Button>
                    <Plus className="h-4 w-4 mr-2" />
                    {TEXT.DASHBOARD.REQUESTED_GIFTS.SELECT_BUTTON}
                  </Button>
                </DialogTrigger>
                <DialogContent className="max-w-3xl max-h-[80vh] overflow-y-auto">
                  <DialogHeader>
                    <DialogTitle>{TEXT.DASHBOARD.REQUESTED_GIFTS.SELECT_DIALOG_TITLE}</DialogTitle>
                  </DialogHeader>
                  <div className="space-y-2">
                    {availableRequestedGifts.map((gift) => (
                      <div
                        key={gift.id}
                        className="flex items-center justify-between p-3 border rounded hover:bg-accent"
                      >
                        <div className="flex-1">
                          <p className="font-medium">{gift.whoWants}</p>
                          <p className="text-sm text-muted-foreground">{gift.name}</p>
                          <p className="text-sm font-semibold">${gift.price.toLocaleString()}</p>
                        </div>
                        <Button onClick={() => handleClaimGift(gift)}>
                          {TEXT.DASHBOARD.REQUESTED_GIFTS.GIFT_BUTTON}
                        </Button>
                      </div>
                    ))}
                    {availableRequestedGifts.length === 0 && (
                      <p className="text-center text-muted-foreground py-8">
                        No hay regalos disponibles
                      </p>
                    )}
                  </div>
                </DialogContent>
              </Dialog>
            </div>

            {isMobile ? (
              <div className="space-y-2">
                {myClaimedGifts.map((gift) => (
                  <div
                    key={gift.id}
                    className="p-3 border rounded cursor-pointer hover:bg-accent"
                    onClick={() => openRequestedDetail(gift)}
                  >
                    <p className="font-medium">{gift.name}</p>
                    <p className="text-sm text-muted-foreground">{gift.whoWants}</p>
                    <p className="text-sm font-semibold">${gift.price.toLocaleString()}</p>
                  </div>
                ))}
                {myClaimedGifts.length === 0 && (
                  <p className="text-center text-muted-foreground py-4">No has comprometido ningún regalo</p>
                )}
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{TEXT.DASHBOARD.REQUESTED_GIFTS.TABLE_WHO_WANTS}</TableHead>
                    <TableHead>{TEXT.DASHBOARD.REQUESTED_GIFTS.TABLE_NAME}</TableHead>
                    <TableHead>{TEXT.DASHBOARD.REQUESTED_GIFTS.TABLE_PRICE}</TableHead>
                    <TableHead>{TEXT.DASHBOARD.REQUESTED_GIFTS.TABLE_ACTIONS}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {myClaimedGifts.map((gift) => (
                    <TableRow
                      key={gift.id}
                      className="cursor-pointer hover:bg-accent"
                      onClick={() => openRequestedDetail(gift)}
                    >
                      <TableCell>{gift.whoWants}</TableCell>
                      <TableCell className="font-medium">{gift.name}</TableCell>
                      <TableCell>${gift.price.toLocaleString()}</TableCell>
                      <TableCell>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={(e) => {
                            e.stopPropagation();
                            requestDelete("claimed", gift.id, gift.name);
                          }}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                  {myClaimedGifts.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={4} className="text-center text-muted-foreground py-4">
                        No has comprometido ningún regalo
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            )}
          </Card>

          {/* Additional Gifts Section */}
          <Card className="p-6 shadow-christmas backdrop-blur-sm bg-card/95">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-semibold">
                {TEXT.DASHBOARD.ADDITIONAL_GIFTS.TITLE}
              </h2>
              <Dialog
                open={isAdditionalDialogOpen}
                onOpenChange={(open) => {
                  setIsAdditionalDialogOpen(open);
                  if (!open) {
                    setEditingAdditional(null);
                    setAdditionalForm({
                      recipient: "",
                      name: "",
                      description: "",
                      link: "",
                      price: "",
                      place: "",
                      imageBase64: "",
                    });
                  }
                }}
              >
                <DialogTrigger asChild>
                  <Button>
                    <Plus className="h-4 w-4 mr-2" />
                    {TEXT.DASHBOARD.ADDITIONAL_GIFTS.ADD_BUTTON}
                  </Button>
                </DialogTrigger>
                <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
                  <DialogHeader>
                    <DialogTitle>
                      {editingAdditional
                        ? TEXT.DASHBOARD.ADDITIONAL_GIFTS.EDIT_DIALOG_TITLE
                        : TEXT.DASHBOARD.ADDITIONAL_GIFTS.ADD_DIALOG_TITLE}
                    </DialogTitle>
                  </DialogHeader>
                  <div className="space-y-4">
                    <div>
                      <Label>{TEXT.DASHBOARD.ADDITIONAL_GIFTS.RECIPIENT_LABEL}</Label>
                      <Input
                        value={additionalForm.recipient}
                        onChange={(e) =>
                          setAdditionalForm({ ...additionalForm, recipient: e.target.value })
                        }
                        placeholder={TEXT.DASHBOARD.ADDITIONAL_GIFTS.RECIPIENT_PLACEHOLDER}
                      />
                    </div>
                    <div>
                      <Label>{TEXT.DASHBOARD.ADDITIONAL_GIFTS.NAME_LABEL}</Label>
                      <Input
                        value={additionalForm.name}
                        onChange={(e) =>
                          setAdditionalForm({ ...additionalForm, name: e.target.value })
                        }
                        placeholder={TEXT.DASHBOARD.ADDITIONAL_GIFTS.NAME_PLACEHOLDER}
                      />
                    </div>
                    <div>
                      <Label>{TEXT.DASHBOARD.ADDITIONAL_GIFTS.DESCRIPTION_LABEL}</Label>
                      <Textarea
                        value={additionalForm.description}
                        onChange={(e) =>
                          setAdditionalForm({ ...additionalForm, description: e.target.value })
                        }
                        placeholder={TEXT.DASHBOARD.ADDITIONAL_GIFTS.DESCRIPTION_PLACEHOLDER}
                        rows={3}
                      />
                    </div>
                    <div>
                      <Label>{TEXT.DASHBOARD.ADDITIONAL_GIFTS.LINK_LABEL}</Label>
                      <Input
                        value={additionalForm.link}
                        onChange={(e) =>
                          setAdditionalForm({ ...additionalForm, link: e.target.value })
                        }
                        placeholder={TEXT.DASHBOARD.ADDITIONAL_GIFTS.LINK_PLACEHOLDER}
                      />
                    </div>
                    <div>
                      <Label>{TEXT.DASHBOARD.ADDITIONAL_GIFTS.PRICE_LABEL}</Label>
                      <Input
                        type="number"
                        value={additionalForm.price}
                        onChange={(e) =>
                          setAdditionalForm({ ...additionalForm, price: e.target.value })
                        }
                        placeholder={TEXT.DASHBOARD.ADDITIONAL_GIFTS.PRICE_PLACEHOLDER}
                      />
                    </div>
                    <div>
                      <Label>{TEXT.DASHBOARD.ADDITIONAL_GIFTS.PLACE_LABEL}</Label>
                      <Input
                        value={additionalForm.place}
                        onChange={(e) =>
                          setAdditionalForm({ ...additionalForm, place: e.target.value })
                        }
                        placeholder={TEXT.DASHBOARD.ADDITIONAL_GIFTS.PLACE_PLACEHOLDER}
                      />
                    </div>
                    <div>
                      <Label>{TEXT.DASHBOARD.ADDITIONAL_GIFTS.PHOTO_LABEL}</Label>
                      <div className="space-y-2">
                        <Input
                          type="file"
                          accept="image/jpeg,image/jpg,image/png,image/webp"
                          onChange={handleAdditionalImageUpload}
                          className="cursor-pointer"
                        />
                        <p className="text-sm text-muted-foreground">
                          {TEXT.DASHBOARD.ADDITIONAL_GIFTS.PHOTO_DRAG}
                        </p>
                        {additionalForm.imageBase64 && (
                          <img
                            src={additionalForm.imageBase64}
                            alt="Preview"
                            className="max-w-xs rounded border cursor-pointer"
                            onClick={() => openImageViewer(additionalForm.imageBase64)}
                          />
                        )}
                      </div>
                    </div>
                    <div className="flex gap-2 justify-end">
                      <Button
                        variant="outline"
                        onClick={() => {
                          setIsAdditionalDialogOpen(false);
                          setEditingAdditional(null);
                          setAdditionalForm({
                            recipient: "",
                            name: "",
                            description: "",
                            link: "",
                            price: "",
                            place: "",
                            imageBase64: "",
                          });
                        }}
                      >
                        {TEXT.DASHBOARD.ADDITIONAL_GIFTS.CANCEL_BUTTON}
                      </Button>
                      <Button onClick={handleSaveAdditional}>
                        {TEXT.DASHBOARD.ADDITIONAL_GIFTS.SAVE_BUTTON}
                      </Button>
                    </div>
                  </div>
                </DialogContent>
              </Dialog>
            </div>

            {isMobile ? (
              <div className="space-y-2">
                {additionalGifts.map((gift) => (
                  <div
                    key={gift.id}
                    className="p-3 border rounded cursor-pointer hover:bg-accent"
                    onClick={() => openAdditionalDetail(gift)}
                  >
                    <p className="font-medium">{gift.name}</p>
                    <p className="text-sm text-muted-foreground">Para: {gift.recipient}</p>
                    <p className="text-sm font-semibold">${gift.price.toLocaleString()}</p>
                  </div>
                ))}
                {additionalGifts.length === 0 && (
                  <p className="text-center text-muted-foreground py-4">No tienes regalos adicionales</p>
                )}
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{TEXT.DASHBOARD.ADDITIONAL_GIFTS.TABLE_PHOTO}</TableHead>
                    <TableHead>{TEXT.DASHBOARD.ADDITIONAL_GIFTS.TABLE_RECIPIENT}</TableHead>
                    <TableHead>{TEXT.DASHBOARD.ADDITIONAL_GIFTS.TABLE_NAME}</TableHead>
                    <TableHead>{TEXT.DASHBOARD.ADDITIONAL_GIFTS.TABLE_DESCRIPTION}</TableHead>
                    <TableHead>{TEXT.DASHBOARD.ADDITIONAL_GIFTS.TABLE_PLACE}</TableHead>
                    <TableHead>{TEXT.DASHBOARD.ADDITIONAL_GIFTS.TABLE_LINK}</TableHead>
                    <TableHead>{TEXT.DASHBOARD.ADDITIONAL_GIFTS.TABLE_PRICE}</TableHead>
                    <TableHead>{TEXT.DASHBOARD.ADDITIONAL_GIFTS.TABLE_ACTIONS}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {additionalGifts.map((gift) => (
                    <TableRow
                      key={gift.id}
                      className="cursor-pointer hover:bg-accent"
                      onClick={() => openAdditionalDetail(gift)}
                    >
                      <TableCell>
                        {gift.imageBase64 ? (
                          <img
                            src={gift.imageBase64}
                            alt={gift.name}
                            className="w-12 h-12 object-cover rounded cursor-pointer"
                            onClick={(e) => {
                              e.stopPropagation();
                              openImageViewer(gift.imageBase64!);
                            }}
                          />
                        ) : (
                          <div className="w-12 h-12 bg-muted rounded" />
                        )}
                      </TableCell>
                      <TableCell>{gift.recipient}</TableCell>
                      <TableCell className="font-medium">{gift.name}</TableCell>
                      <TableCell className="max-w-xs">
                        <div className="prose prose-sm max-w-none break-words">
                          <ReactMarkdown>{gift.description || ""}</ReactMarkdown>
                        </div>
                      </TableCell>
                      <TableCell>{gift.place || "-"}</TableCell>
                      <TableCell>
                        {gift.link ? (
                          <a
                            href={gift.link}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-primary hover:underline"
                            onClick={(e) => e.stopPropagation()}
                          >
                            Ver
                          </a>
                        ) : (
                          "-"
                        )}
                      </TableCell>
                      <TableCell>${gift.price.toLocaleString()}</TableCell>
                      <TableCell>
                        <div className="flex gap-2">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={(e) => {
                              e.stopPropagation();
                              openEditAdditional(gift);
                            }}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={(e) => {
                              e.stopPropagation();
                              requestDelete("additional", gift.id, gift.name);
                            }}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                  {additionalGifts.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={8} className="text-center text-muted-foreground py-4">
                        No tienes regalos adicionales
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            )}
          </Card>
        </div>
      </main>

      {/* My Wish Detail Modal (Mobile) */}
      <Dialog open={isMyWishDetailOpen} onOpenChange={setIsMyWishDetailOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{selectedMyWishDetail?.name}</DialogTitle>
          </DialogHeader>
          {selectedMyWishDetail && (
            <div className="space-y-4">
              {selectedMyWishDetail.imageBase64 && (
                <img
                  src={selectedMyWishDetail.imageBase64}
                  alt={selectedMyWishDetail.name}
                  className="w-full rounded cursor-pointer"
                  onClick={() => openImageViewer(selectedMyWishDetail.imageBase64!)}
                />
              )}
              {selectedMyWishDetail.description && (
                <div className="prose prose-sm">
                  <ReactMarkdown>{selectedMyWishDetail.description}</ReactMarkdown>
                </div>
              )}
              <p><strong>Precio:</strong> ${selectedMyWishDetail.price.toLocaleString()}</p>
              {selectedMyWishDetail.place && <p><strong>Lugar:</strong> {selectedMyWishDetail.place}</p>}
              {selectedMyWishDetail.link && (
                <a
                  href={selectedMyWishDetail.link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-primary hover:underline block"
                >
                  Ver enlace
                </a>
              )}
              <div className="flex gap-2 pt-4">
                <Button variant="outline" onClick={() => {
                  setIsMyWishDetailOpen(false);
                  openEditMyWish(selectedMyWishDetail);
                }}>
                  <Pencil className="h-4 w-4 mr-2" />
                  Editar
                </Button>
                <Button variant="destructive" onClick={() => {
                  requestDelete("myWish", selectedMyWishDetail.id, selectedMyWishDetail.name);
                }}>
                  <Trash2 className="h-4 w-4 mr-2" />
                  Eliminar
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Requested Gift Detail Modal */}
      <Dialog open={isRequestedDetailOpen} onOpenChange={setIsRequestedDetailOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{selectedRequestedDetail?.name}</DialogTitle>
          </DialogHeader>
          {selectedRequestedDetail && (
            <div className="space-y-4">
              {selectedRequestedDetail.imageBase64 && (
                <img
                  src={selectedRequestedDetail.imageBase64}
                  alt={selectedRequestedDetail.name}
                  className="w-full rounded cursor-pointer"
                  onClick={() => openImageViewer(selectedRequestedDetail.imageBase64!)}
                />
              )}
              <p><strong>Quién lo quiere:</strong> {selectedRequestedDetail.whoWants}</p>
              {selectedRequestedDetail.description && (
                <div className="prose prose-sm">
                  <ReactMarkdown>{selectedRequestedDetail.description}</ReactMarkdown>
                </div>
              )}
              <p><strong>Precio:</strong> ${selectedRequestedDetail.price.toLocaleString()}</p>
              {selectedRequestedDetail.place && <p><strong>Lugar:</strong> {selectedRequestedDetail.place}</p>}
              {selectedRequestedDetail.link && (
                <a
                  href={selectedRequestedDetail.link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-primary hover:underline block"
                >
                  Ver enlace
                </a>
              )}
              <div className="pt-4">
                <Button variant="destructive" onClick={() => {
                  requestDelete("claimed", selectedRequestedDetail.id, selectedRequestedDetail.name);
                }}>
                  <Trash2 className="h-4 w-4 mr-2" />
                  Liberar regalo
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Additional Gift Detail Modal */}
      <Dialog open={isAdditionalDetailOpen} onOpenChange={setIsAdditionalDetailOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{selectedAdditionalDetail?.name}</DialogTitle>
          </DialogHeader>
          {selectedAdditionalDetail && (
            <div className="space-y-4">
              {selectedAdditionalDetail.imageBase64 && (
                <img
                  src={selectedAdditionalDetail.imageBase64}
                  alt={selectedAdditionalDetail.name}
                  className="w-full rounded cursor-pointer"
                  onClick={() => openImageViewer(selectedAdditionalDetail.imageBase64!)}
                />
              )}
              <p><strong>Para:</strong> {selectedAdditionalDetail.recipient}</p>
              {selectedAdditionalDetail.description && (
                <div className="prose prose-sm">
                  <ReactMarkdown>{selectedAdditionalDetail.description}</ReactMarkdown>
                </div>
              )}
              <p><strong>Precio:</strong> ${selectedAdditionalDetail.price.toLocaleString()}</p>
              {selectedAdditionalDetail.place && <p><strong>Lugar:</strong> {selectedAdditionalDetail.place}</p>}
              {selectedAdditionalDetail.link && (
                <a
                  href={selectedAdditionalDetail.link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-primary hover:underline block"
                >
                  Ver enlace
                </a>
              )}
              <div className="flex gap-2 pt-4">
                <Button variant="outline" onClick={() => {
                  setIsAdditionalDetailOpen(false);
                  openEditAdditional(selectedAdditionalDetail);
                }}>
                  <Pencil className="h-4 w-4 mr-2" />
                  Editar
                </Button>
                <Button variant="destructive" onClick={() => {
                  requestDelete("additional", selectedAdditionalDetail.id, selectedAdditionalDetail.name);
                }}>
                  <Trash2 className="h-4 w-4 mr-2" />
                  Eliminar
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Image Viewer Modal */}
      <Dialog open={imageViewerOpen} onOpenChange={setImageViewerOpen}>
        <DialogContent className="max-w-4xl p-0 bg-transparent border-none">
          <Button
            variant="ghost"
            size="icon"
            className="absolute top-2 right-2 z-10 bg-black/50 hover:bg-black/70 text-white"
            onClick={() => setImageViewerOpen(false)}
          >
            <X className="h-6 w-6" />
          </Button>
          <img
            src={viewingImage}
            alt="Vista ampliada"
            className="w-full h-auto max-h-[90vh] object-contain rounded-lg"
          />
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Modal */}
      <AlertDialog open={deleteConfirmOpen} onOpenChange={setDeleteConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Confirmar eliminación?</AlertDialogTitle>
            <AlertDialogDescription>
              {pendingDelete?.type === "claimed"
                ? `¿Estás seguro de que quieres liberar "${pendingDelete?.name}"? El regalo volverá al pool disponible.`
                : `¿Estás seguro de que quieres eliminar "${pendingDelete?.name}"? Esta acción no se puede deshacer.`
              }
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDelete}>
              {pendingDelete?.type === "claimed" ? "Liberar" : "Eliminar"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default Dashboard;
