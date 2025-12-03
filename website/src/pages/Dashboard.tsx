import { useState, useEffect } from "react";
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
import { Pencil, Plus, Trash2, X } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { convertImageToWebP } from "@/lib/imageUtils";
import { Gift, RequestedGift, AdditionalGift } from "@/types/gift";
import { useIsMobile } from "@/hooks/use-mobile";
import { TEXT, show } from "@/lib/text";
import { IMAGE_CONFIG, STAR_CONFIG } from "@/lib/config";
import ReactMarkdown from "react-markdown";
import christmasHero from "@/assets/christmas-hero.jpg";
import { StarryBackground } from "@/components/StarryBackground";

const Dashboard = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const isMobile = useIsMobile();

  const [currentUser] = useState("María García");
  const [budget, setBudget] = useState(50000);
  const [isBudgetDialogOpen, setIsBudgetDialogOpen] = useState(false);
  const [tempBudget, setTempBudget] = useState(budget);

  // My Wishes
  const [myWishes, setMyWishes] = useState<Gift[]>([
    {
      id: "1",
      name: "Libro de Cocina Italiana",
      description: "Un libro con **recetas auténticas** de Italia",
      link: "https://example.com/libro",
      price: 15000,
      place: "Librería Nacional",
      imageBase64: "",
      createdAt: new Date().toISOString(),
    },
  ]);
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

  // Requested Gifts (Pool)
  const [requestedGifts, setRequestedGifts] = useState<RequestedGift[]>([
    {
      id: "r1",
      whoWants: "Juan Pérez",
      name: "Audífonos Bluetooth",
      description: "Audífonos con *cancelación de ruido*",
      price: 25000,
      place: "Tienda Electrónica",
      link: "https://example.com/audifonos",
      imageBase64: "",
      createdAt: new Date().toISOString(),
    },
    {
      id: "r2",
      whoWants: "Ana López",
      name: "Set de Té",
      description: "Set con tetera y tazas",
      price: 12000,
      claimedBy: "Pedro Gómez",
      createdAt: new Date().toISOString(),
    },
  ]);
  const [myClaimedGifts, setMyClaimedGifts] = useState<RequestedGift[]>([]);
  const [isRequestedSelectOpen, setIsRequestedSelectOpen] = useState(false);
  const [isRequestedDetailOpen, setIsRequestedDetailOpen] = useState(false);
  const [selectedRequestedDetail, setSelectedRequestedDetail] = useState<RequestedGift | null>(null);

  // Additional Gifts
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

  useEffect(() => {
    const storedBudget = localStorage.getItem("userBudget");
    if (storedBudget) setBudget(parseFloat(storedBudget));

    const storedWishes = localStorage.getItem("myWishes");
    if (storedWishes) setMyWishes(JSON.parse(storedWishes));

    const storedClaimed = localStorage.getItem("myClaimedGifts");
    if (storedClaimed) setMyClaimedGifts(JSON.parse(storedClaimed));

    const storedAdditional = localStorage.getItem("additionalGifts");
    if (storedAdditional) setAdditionalGifts(JSON.parse(storedAdditional));
  }, []);

  const totalExpenses = [...myClaimedGifts, ...additionalGifts].reduce(
    (sum, gift) => sum + gift.price,
    0
  );
  const remaining = budget - totalExpenses;

  const handleLogout = () => {
    localStorage.removeItem("currentUser");
    navigate("/auth");
  };

  const handleSaveBudget = () => {
    setBudget(tempBudget);
    localStorage.setItem("userBudget", tempBudget.toString());
    setIsBudgetDialogOpen(false);
    toast({
      title: "Presupuesto actualizado",
      description: `Nuevo presupuesto: $${tempBudget.toLocaleString()}`,
    });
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

  const handleSaveMyWish = () => {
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

    if (editingMyWish) {
      const updated = myWishes.map((w) =>
        w.id === editingMyWish.id
          ? {
            ...w,
            description: myWishForm.description,
            link: myWishForm.link,
            place: myWishForm.place,
            imageBase64: myWishForm.imageBase64,
          }
          : w
      );
      setMyWishes(updated);
      localStorage.setItem("myWishes", JSON.stringify(updated));
    } else {
      const newWish: Gift = {
        id: Date.now().toString(),
        name: myWishForm.name,
        description: myWishForm.description,
        link: myWishForm.link,
        price: Number(myWishForm.price),
        place: myWishForm.place,
        imageBase64: myWishForm.imageBase64,
        createdAt: new Date().toISOString(),
      };
      const updated = [...myWishes, newWish];
      setMyWishes(updated);
      localStorage.setItem("myWishes", JSON.stringify(updated));
    }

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
  };

  const handleDeleteMyWish = (id: string) => {
    const updated = myWishes.filter((w) => w.id !== id);
    setMyWishes(updated);
    localStorage.setItem("myWishes", JSON.stringify(updated));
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
  const handleClaimGift = (gift: RequestedGift) => {
    const updated = [...myClaimedGifts, gift];
    setMyClaimedGifts(updated);
    localStorage.setItem("myClaimedGifts", JSON.stringify(updated));
    setIsRequestedSelectOpen(false);
    toast({
      title: "Regalo comprometido",
      description: `Has comprometido regalar "${gift.name}" a ${gift.whoWants}`,
    });
  };

  const handleUnclaimGift = (id: string) => {
    const updated = myClaimedGifts.filter((g) => g.id !== id);
    setMyClaimedGifts(updated);
    localStorage.setItem("myClaimedGifts", JSON.stringify(updated));
    toast({
      title: "Regalo liberado",
      description: "El regalo ha sido liberado de vuelta al pool",
    });
  };

  const openRequestedDetail = (gift: RequestedGift) => {
    setSelectedRequestedDetail(gift);
    setIsRequestedDetailOpen(true);
  };

  const availableRequestedGifts = requestedGifts
    .filter((g) => !g.claimedBy && !myClaimedGifts.find((c) => c.id === g.id))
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

  const handleSaveAdditional = () => {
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

    if (editingAdditional) {
      const updated = additionalGifts.map((g) =>
        g.id === editingAdditional.id
          ? {
            ...g,
            recipient: additionalForm.recipient,
            name: additionalForm.name,
            description: additionalForm.description,
            link: additionalForm.link,
            price: Number(additionalForm.price),
            place: additionalForm.place,
            imageBase64: additionalForm.imageBase64,
          }
          : g
      );
      setAdditionalGifts(updated);
      localStorage.setItem("additionalGifts", JSON.stringify(updated));
    } else {
      const newGift: AdditionalGift = {
        id: Date.now().toString(),
        recipient: additionalForm.recipient,
        name: additionalForm.name,
        description: additionalForm.description,
        link: additionalForm.link,
        price: Number(additionalForm.price),
        place: additionalForm.place,
        imageBase64: additionalForm.imageBase64,
        createdAt: new Date().toISOString(),
      };
      const updated = [...additionalGifts, newGift];
      setAdditionalGifts(updated);
      localStorage.setItem("additionalGifts", JSON.stringify(updated));
    }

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
  };

  const handleDeleteAdditional = (id: string) => {
    const updated = additionalGifts.filter((g) => g.id !== id);
    setAdditionalGifts(updated);
    localStorage.setItem("additionalGifts", JSON.stringify(updated));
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
                {TEXT.DASHBOARD.GREETING ? TEXT.DASHBOARD.GREETING(currentUser) : `Hola, ${currentUser}`}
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
                <Dialog open={isBudgetDialogOpen} onOpenChange={setIsBudgetDialogOpen}>
                  <DialogTrigger asChild>
                    <Button variant="outline" size="sm" onClick={() => setTempBudget(budget)}>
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
                            onClick={() => handleDeleteMyWish(wish.id)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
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
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{TEXT.DASHBOARD.REQUESTED_GIFTS.TABLE_CLAIMED}</TableHead>
                    <TableHead>{TEXT.DASHBOARD.REQUESTED_GIFTS.TABLE_WHO_WANTS}</TableHead>
                    <TableHead>{TEXT.DASHBOARD.REQUESTED_GIFTS.TABLE_NAME}</TableHead>
                    <TableHead>{TEXT.DASHBOARD.REQUESTED_GIFTS.TABLE_PRICE}</TableHead>
                    <TableHead>{TEXT.DASHBOARD.REQUESTED_GIFTS.TABLE_ACTIONS}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {myClaimedGifts.map((gift) => (
                    <TableRow key={gift.id}>
                      <TableCell>✓</TableCell>
                      <TableCell>{gift.whoWants}</TableCell>
                      <TableCell
                        className="font-medium cursor-pointer hover:text-primary"
                        onClick={() => openRequestedDetail(gift)}
                      >
                        {gift.name}
                      </TableCell>
                      <TableCell
                        className="cursor-pointer hover:text-primary"
                        onClick={() => openRequestedDetail(gift)}
                      >
                        ${gift.price.toLocaleString()}
                      </TableCell>
                      <TableCell>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleUnclaimGift(gift.id)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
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
                    <TableRow key={gift.id}>
                      <TableCell>
                        {gift.imageBase64 ? (
                          <img
                            src={gift.imageBase64}
                            alt={gift.name}
                            className="w-12 h-12 object-cover rounded cursor-pointer"
                            onClick={() => openImageViewer(gift.imageBase64!)}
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
                            onClick={() => openEditAdditional(gift)}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleDeleteAdditional(gift.id)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </Card>
        </div>
      </main>

      {/* My Wish Detail Modal */}
      <Dialog open={isMyWishDetailOpen} onOpenChange={setIsMyWishDetailOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{TEXT.DASHBOARD.MY_WISHES.DETAIL_DIALOG_TITLE}</DialogTitle>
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
              <div>
                <p className="text-sm text-muted-foreground">
                  {TEXT.DASHBOARD.MY_WISHES.TABLE_NAME}
                </p>
                <p className="font-semibold">{selectedMyWishDetail.name}</p>
              </div>
              {selectedMyWishDetail.description && (
                <div>
                  <p className="text-sm text-muted-foreground">
                    {TEXT.DASHBOARD.MY_WISHES.TABLE_DESCRIPTION}
                  </p>
                  <div className="prose prose-sm max-w-none">
                    <ReactMarkdown>{selectedMyWishDetail.description}</ReactMarkdown>
                  </div>
                </div>
              )}
              {selectedMyWishDetail.place && (
                <div>
                  <p className="text-sm text-muted-foreground">
                    {TEXT.DASHBOARD.MY_WISHES.TABLE_PLACE}
                  </p>
                  <p>{selectedMyWishDetail.place}</p>
                </div>
              )}
              {selectedMyWishDetail.link && (
                <div>
                  <p className="text-sm text-muted-foreground">
                    {TEXT.DASHBOARD.MY_WISHES.TABLE_LINK}
                  </p>
                  <a
                    href={selectedMyWishDetail.link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-primary hover:underline"
                  >
                    {selectedMyWishDetail.link}
                  </a>
                </div>
              )}
              <div>
                <p className="text-sm text-muted-foreground">
                  {TEXT.DASHBOARD.MY_WISHES.TABLE_PRICE}
                </p>
                <p className="text-xl font-semibold">
                  ${selectedMyWishDetail.price.toLocaleString()}
                </p>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Requested Gift Detail Modal */}
      <Dialog open={isRequestedDetailOpen} onOpenChange={setIsRequestedDetailOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{TEXT.DASHBOARD.REQUESTED_GIFTS.DETAIL_DIALOG_TITLE}</DialogTitle>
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
              <div>
                <p className="text-sm text-muted-foreground">
                  {TEXT.DASHBOARD.REQUESTED_GIFTS.WHO_WANTS_LABEL}
                </p>
                <p className="font-semibold">{selectedRequestedDetail.whoWants}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">
                  {TEXT.DASHBOARD.REQUESTED_GIFTS.NAME_LABEL}
                </p>
                <p className="font-semibold">{selectedRequestedDetail.name}</p>
              </div>
              {selectedRequestedDetail.description && (
                <div>
                  <p className="text-sm text-muted-foreground">
                    {TEXT.DASHBOARD.MY_WISHES.TABLE_DESCRIPTION}
                  </p>
                  <div className="prose prose-sm max-w-none">
                    <ReactMarkdown>{selectedRequestedDetail.description}</ReactMarkdown>
                  </div>
                </div>
              )}
              {selectedRequestedDetail.place && (
                <div>
                  <p className="text-sm text-muted-foreground">
                    {TEXT.DASHBOARD.REQUESTED_GIFTS.PLACE_LABEL}
                  </p>
                  <p>{selectedRequestedDetail.place}</p>
                </div>
              )}
              {selectedRequestedDetail.link && (
                <div>
                  <p className="text-sm text-muted-foreground">
                    {TEXT.DASHBOARD.REQUESTED_GIFTS.LINK_LABEL}
                  </p>
                  <a
                    href={selectedRequestedDetail.link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-primary hover:underline"
                  >
                    {selectedRequestedDetail.link}
                  </a>
                </div>
              )}
              <div>
                <p className="text-sm text-muted-foreground">
                  {TEXT.DASHBOARD.REQUESTED_GIFTS.PRICE_LABEL}
                </p>
                <p className="text-xl font-semibold">
                  ${selectedRequestedDetail.price.toLocaleString()}
                </p>
              </div>
              <Button onClick={() => setIsRequestedDetailOpen(false)} className="w-full">
                {TEXT.DASHBOARD.REQUESTED_GIFTS.CLOSE_BUTTON}
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Additional Gift Detail Modal */}
      <Dialog open={isAdditionalDetailOpen} onOpenChange={setIsAdditionalDetailOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{TEXT.DASHBOARD.ADDITIONAL_GIFTS.DETAIL_DIALOG_TITLE}</DialogTitle>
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
              <div>
                <p className="text-sm text-muted-foreground">
                  {TEXT.DASHBOARD.ADDITIONAL_GIFTS.TABLE_RECIPIENT}
                </p>
                <p className="font-semibold">{selectedAdditionalDetail.recipient}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">
                  {TEXT.DASHBOARD.ADDITIONAL_GIFTS.TABLE_NAME}
                </p>
                <p className="font-semibold">{selectedAdditionalDetail.name}</p>
              </div>
              {selectedAdditionalDetail.description && (
                <div>
                  <p className="text-sm text-muted-foreground">
                    {TEXT.DASHBOARD.ADDITIONAL_GIFTS.TABLE_DESCRIPTION}
                  </p>
                  <div className="prose prose-sm max-w-none">
                    <ReactMarkdown>{selectedAdditionalDetail.description}</ReactMarkdown>
                  </div>
                </div>
              )}
              {selectedAdditionalDetail.place && (
                <div>
                  <p className="text-sm text-muted-foreground">
                    {TEXT.DASHBOARD.ADDITIONAL_GIFTS.TABLE_PLACE}
                  </p>
                  <p>{selectedAdditionalDetail.place}</p>
                </div>
              )}
              {selectedAdditionalDetail.link && (
                <div>
                  <p className="text-sm text-muted-foreground">
                    {TEXT.DASHBOARD.ADDITIONAL_GIFTS.TABLE_LINK}
                  </p>
                  <a
                    href={selectedAdditionalDetail.link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-primary hover:underline"
                  >
                    {selectedAdditionalDetail.link}
                  </a>
                </div>
              )}
              <div>
                <p className="text-sm text-muted-foreground">
                  {TEXT.DASHBOARD.ADDITIONAL_GIFTS.TABLE_PRICE}
                </p>
                <p className="text-xl font-semibold">
                  ${selectedAdditionalDetail.price.toLocaleString()}
                </p>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Image Viewer Modal */}
      <Dialog open={imageViewerOpen} onOpenChange={setImageViewerOpen}>
        <DialogContent className="max-w-[95vw] max-h-[95vh] p-0">
          <Button
            variant="ghost"
            size="icon"
            className="absolute right-2 top-2 z-50 bg-background/80 hover:bg-background"
            onClick={() => setImageViewerOpen(false)}
          >
            <X className="h-6 w-6" />
          </Button>
          {viewingImage && (
            <img
              src={viewingImage}
              alt="Vista ampliada"
              className="w-full h-full object-contain"
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Dashboard;
