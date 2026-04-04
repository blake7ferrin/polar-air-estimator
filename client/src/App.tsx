import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/NotFound";
import { Route, Switch } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import AppLayout from "./components/AppLayout";

// New v2 pages
import NewJob from "./pages/NewJob";
import DocumentsPage from "./pages/DocumentsPage";
import CustomersPage from "./pages/CustomersPage";
import PricebookPage from "./pages/PricebookPage";
import SettingsPage from "./pages/SettingsPage";
import DocumentGenerator from "./pages/DocumentGenerator";
import DuctCleaningEstimate from "./pages/DuctCleaningEstimate";
import OperatorAssistant from "./pages/OperatorAssistant";

// Existing view pages (still needed for direct links / share URLs)
import EstimateView from "./pages/EstimateView";
import CustomerEstimate from "./pages/CustomerEstimate";
import InspectionView from "./pages/InspectionView";
import RepairEstimateView from "./pages/RepairEstimateView";
import DuctCleaningView from "./pages/DuctCleaningView";

function AppRoutes() {
  return (
    <Switch>
      {/* Main app pages (inside layout) */}
      <Route path="/">
        <AppLayout><NewJob /></AppLayout>
      </Route>
      <Route path="/operator">
        <AppLayout><OperatorAssistant /></AppLayout>
      </Route>
      <Route path="/documents">
        <AppLayout><DocumentsPage /></AppLayout>
      </Route>
      <Route path="/customers">
        <AppLayout><CustomersPage /></AppLayout>
      </Route>
      <Route path="/pricebook">
        <AppLayout><PricebookPage /></AppLayout>
      </Route>
      <Route path="/settings">
        <AppLayout><SettingsPage /></AppLayout>
      </Route>
      <Route path="/generate">
        <AppLayout><DocumentGenerator /></AppLayout>
      </Route>
      <Route path="/duct-estimate">
        <AppLayout><DuctCleaningEstimate /></AppLayout>
      </Route>

      {/* Shareable view pages (no sidebar — standalone for customer links) */}
      <Route path="/estimate/:shareId" component={EstimateView} />
      <Route path="/inspection/:shareId" component={InspectionView} />
      <Route path="/repair/:shareId" component={RepairEstimateView} />
      <Route path="/duct-cleaning/:shareId" component={DuctCleaningView} />
      <Route path="/e/:shareId" component={CustomerEstimate} />

      <Route path="/404" component={NotFound} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider defaultTheme="light">
        <TooltipProvider>
          <Toaster />
          <AppRoutes />
        </TooltipProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
