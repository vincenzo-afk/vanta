import DemoOne from "@/components/demo-one";

export default function ThemeDemoPage() {
    return (
        <div className="min-h-screen flex flex-col items-center justify-center gap-4">
            <h1 className="text-2xl font-bold">Animated Theme Toggle Demo</h1>
            <DemoOne />
            <p className="text-muted-foreground">Click the sun/moon to toggle theme.</p>
        </div>
    );
}
