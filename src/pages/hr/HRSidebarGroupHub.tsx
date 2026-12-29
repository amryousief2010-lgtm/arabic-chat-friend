import { Link } from "react-router-dom";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/hooks/useAuth";
import {
  findHrSidebarGroup,
  hrVisibleTiles,
  type HrSidebarGroupId,
} from "@/config/hrSidebarGroups";
import { BRAND, BRAND_GRADIENT, SCALE, tint } from "@/lib/hr/brand";

interface HRSidebarGroupHubProps {
  groupId: HrSidebarGroupId;
}

const HRSidebarGroupHub = ({ groupId }: HRSidebarGroupHubProps) => {
  const { role, roles } = useAuth();
  const userRoles = roles && roles.length > 0 ? roles : role ? [role] : [];
  const group = findHrSidebarGroup(groupId);
  const tiles = hrVisibleTiles(group, userRoles);

  if (tiles.length === 0) {
    return (
      <DashboardLayout>
        <Card>
          <CardHeader>
            <CardTitle>غير مصرح</CardTitle>
            <CardDescription>هذه الصفحة غير متاحة لدورك الحالي.</CardDescription>
          </CardHeader>
        </Card>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="space-y-5" dir="rtl" data-testid={`hr-group-hub-${group.id}`}>
        <div className="flex items-start gap-3 sm:gap-4">
          <div
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-white sm:h-14 sm:w-14"
            style={{ background: BRAND_GRADIENT }}
          >
            <group.icon className="h-6 w-6 sm:h-7 sm:w-7" />
          </div>
          <div className="min-w-0">
            <h1 className="text-2xl font-extrabold sm:text-3xl" style={{ color: BRAND.purple }}>
              {group.label}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground sm:text-base">{group.description}</p>
          </div>
        </div>

        <div
          className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3"
          data-testid={`hr-group-tiles-${group.id}`}
        >
          {tiles.map((tile) => (
            <Link
              key={tile.path}
              to={tile.path}
              className="block h-full"
              data-testid={`hr-group-tile-${tile.path}`}
            >
              <Card className="h-full transition-shadow hover:shadow-md">
                <CardContent className="flex items-start gap-3 p-4 sm:p-5">
                  <div
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl"
                    style={{ background: tint(BRAND.magenta), color: BRAND.purple }}
                  >
                    <tile.icon className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold leading-snug" style={{ color: BRAND.purple }}>
                      {tile.label}
                    </div>
                    <div className="mt-1 text-xs text-muted-foreground sm:text-sm">{tile.description}</div>
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
        <p className="text-xs text-muted-foreground" style={{ paddingInlineStart: SCALE.xs }}>
          اختر الصفحة المطلوبة للانتقال إليها.
        </p>
      </div>
    </DashboardLayout>
  );
};

export default HRSidebarGroupHub;
