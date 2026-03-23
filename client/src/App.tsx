import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/NotFound";
import { Route, Switch } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import Home from "./pages/Home";
import NewEstimate from "./pages/NewEstimate";
import EstimateView from "./pages/EstimateView";
import CustomerEstimate from "./pages/CustomerEstimate";
import NewInspection from "./pages/NewInspection";
import InspectionView from "./pages/InspectionView";
import RepairEstimate from "./pages/RepairEstimate";
import DuctCleaningEstimate from "./pages/DuctCleaningEstimate";
import DuctCleaningView from "./pages/DuctCleaningView";
import Documents from "./pages/Documents";
import AIRepairEstimate from "./pages/AIRepairEstimate";
import RepairPathSelection from "./pages/RepairPathSelection";
import RepairEstimateView from "./pages/RepairEstimateView";
import HCPSettings from "./pages/HCPSettings";
import AIChat from "./pages/AIChat";
import EstimateList from "./pages/EstimateList";
import BlueprintAnalyzer from "./pages/BlueprintAnalyzer";

function Router() {
  return (
    <Switch>
      <Route path="/" component={Home} />
      <Route path="/new" component={NewEstimate} />
      <Route path="/new-inspection" component={NewInspection} />
      <Route path="/estimate/:shareId" component={EstimateView} />
      <Route path="/inspection/:shareId" component={InspectionView} />
      <Route path="/e/:shareId" component={CustomerEstimate} />
      <Route path="/repair-select" component={RepairPathSelection} />
      <Route path="/repair" component={RepairEstimate} />
      <Route path="/duct-cleaning" component={DuctCleaningEstimate} />
      <Route path="/duct-cleaning/:shareId" component={DuctCleaningView} />
      <Route path="/documents" component={Documents} />
      <Route path="/ai-repair" component={AIRepairEstimate} />
      <Route path="/repair/:shareId" component={RepairEstimateView} />
      <Route path="/settings/integrations" component={HCPSettings} />
      <Route path="/ai-chat" component={AIChat} />
      <Route path="/list/:type" component={EstimateList} />
      <Route path="/blueprint" component={BlueprintAnalyzer} />
      <Route path="/blueprint/:shareId" component={BlueprintAnalyzer} />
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
          <Router />
        </TooltipProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
