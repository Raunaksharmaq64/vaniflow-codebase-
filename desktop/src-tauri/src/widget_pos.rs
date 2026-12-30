//! Pure multi-monitor, DPI-aware floating recording widget positioning math.
//! Supports negative virtual-desktop coordinates and clamps inside the active work area.

use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "kebab-case")]
pub enum WidgetAnchor {
    BottomCenter,
    TopCenter,
    BottomRight,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub struct WorkArea {
    pub x: i32,
    pub y: i32,
    pub width: i32,
    pub height: i32,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub struct WidgetPoint {
    pub x: i32,
    pub y: i32,
}

pub fn calculate_widget_position(
    area: WorkArea,
    widget_width: i32,
    widget_height: i32,
    anchor: WidgetAnchor,
    margin: i32,
) -> WidgetPoint {
    let raw_x = match anchor {
        WidgetAnchor::BottomCenter | WidgetAnchor::TopCenter => {
            area.x + (area.width - widget_width) / 2
        }
        WidgetAnchor::BottomRight => area.x + area.width - widget_width - margin,
    };
    let raw_y = match anchor {
        WidgetAnchor::BottomCenter | WidgetAnchor::BottomRight => {
            area.y + area.height - widget_height - margin
        }
        WidgetAnchor::TopCenter => area.y + margin,
    };

    let max_x = area.x + (area.width - widget_width).max(0);
    let max_y = area.y + (area.height - widget_height).max(0);

    WidgetPoint {
        x: raw_x.clamp(area.x, max_x),
        y: raw_y.clamp(area.y, max_y),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn handles_primary_and_negative_secondary_monitors() {
        let primary = WorkArea {
            x: 0,
            y: 0,
            width: 1920,
            height: 1032,
        };
        let p = calculate_widget_position(primary, 320, 56, WidgetAnchor::BottomCenter, 24);
        assert_eq!(p, WidgetPoint { x: 800, y: 952 });

        let left_monitor = WorkArea {
            x: -1280,
            y: 0,
            width: 1280,
            height: 720,
        };
        let lp = calculate_widget_position(left_monitor, 320, 56, WidgetAnchor::BottomCenter, 24);
        assert_eq!(lp, WidgetPoint { x: -800, y: 640 });
    }
}
